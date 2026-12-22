import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Copy, Eye, FileCode2, FileText, MoveHorizontal, Replace, Search, X } from 'lucide-react';
import type {
  AcademicStylePreset,
  ChartBuilderSpec,
  CslReference,
  DiagnosticIssue,
  DocumentMeta,
  EditorSettings,
  EquationSpec,
  InstitutionProfile,
  PreviewKind,
  ProjectConfig,
  ThemeMode,
  ViewMode,
} from '../types/editor';
import { DEFAULT_WORK_MODES, resolveAcademicFontCss } from '../data/academicCatalog';
import { resolveFontFamilyCss } from '../utils/appSettings';
import { extractDocumentIndices, syncCrossReferenceLabels } from '../utils/academicEngine';
import { resolveIncludeTitlePage, resolveLongQuoteStyle } from '../utils/ondaAHelpers';
import {
  extractCitedKeysFromHtml,
  formatBibliographyEntryHtml,
  sortBibliography,
} from '../utils/citations';
import {
  buildPagedBlocks,
  buildPostTextualBlocks,
  buildPreTextualBlocks,
  buildSheetNumbering,
  computeDocumentPageMaps,
  DEFAULT_PAGED_LABELS_EN,
  DEFAULT_PAGED_LABELS_PT,
  extractTopLevelHtmlBlocks,
  getPaperDimensionsPx,
  getPrintSheetConfig,
  getSheetMarginsPx,
  insertBlankVersoPagesForDuplex,
  paginateBlocksToPages,
} from '../utils/pagedPreview';
import { analyzeDocumentSectionStructure } from '../utils/sectionBreakPolicy';
import {
  resolveCoverAuthorDisplay,
  resolveCoverHeaderConfig,
  resolveInsigniaConfig,
} from '../utils/ondaBHelpers';
import { useUiLocale } from '../contexts/UiLocaleContext';
import {
  ProseMirrorEditor,
  type ProseMirrorController,
  type SelectionContextPayload,
} from './ProseMirrorEditor';
import type { FormatPainterMode } from '../utils/formatPainter';

interface EditorWorkspaceProps {
  pmRef: React.RefObject<ProseMirrorController | null>;
  initialHtml: string;
  docHtml: string;
  view: ViewMode;
  previewKind: PreviewKind;
  onPreviewKindChange: (kind: PreviewKind) => void;
  theme: ThemeMode;
  zoom: number;
  editorSettings: EditorSettings;
  numberedSections: boolean;
  focusMode: boolean;
  isolatedRange?: { start: number; end: number } | null;
  isolatedSectionTitle?: string | null;
  onExitIsolation?: () => void;
  meta: DocumentMeta;
  onChangeDocTitle?: (title: string) => void;
  projectConfig: ProjectConfig;
  activeProfile: InstitutionProfile;
  activeAcademicStyle?: AcademicStylePreset;
  citations: CslReference[];
  issues: DiagnosticIssue[];
  markdownOutput: string;
  onDocChange: (html: string) => void;
  onSelectionContext: (ctx: SelectionContextPayload) => void;
  onDropFiles: (files: FileList) => void;
  srOpen: boolean;
  onCloseSr: () => void;
  onCountMatches: (query: string) => number;
  onReplaceAll: (query: string, replacement: string) => number;
  onOpenMetadata: () => void;
  onOpenProfileModal: () => void;
  onOpenAcademicStyleModal?: () => void;
  onEditorContextMenu: (e: React.MouseEvent<HTMLDivElement>) => void;
  onEditEquation: (spec: EquationSpec, editPos: number) => void;
  onEditChart: (spec: ChartBuilderSpec, editPos: number) => void;
  onOpenCitationModal?: (params?: {
    query?: string;
    replaceRange?: { from: number; to: number };
  }) => void;
  onEditCitationRef?: (ref: CslReference) => void;
  citationRulesRevision?: number;
  activeBlockIndex?: number;
  onCalculatedPageCount?: (count: number) => void;
  formatPainterMode?: FormatPainterMode;
  onFormatPainterMouseApply?: () => void;
  onFormatPainterShortcut?: (action: 'copy' | 'apply' | 'cancel') => boolean;
}

export const EditorWorkspace: React.FC<EditorWorkspaceProps> = ({
  pmRef,
  initialHtml,
  docHtml,
  view,
  previewKind,
  onPreviewKindChange,
  theme,
  zoom,
  editorSettings,
  numberedSections,
  focusMode,
  isolatedRange = null,
  isolatedSectionTitle = null,
  onExitIsolation,
  meta,
  onChangeDocTitle,
  projectConfig,
  activeProfile,
  activeAcademicStyle,
  citations,
  issues,
  markdownOutput,
  onDocChange,
  onSelectionContext,
  onDropFiles,
  srOpen,
  onCloseSr,
  onCountMatches,
  onReplaceAll,
  onOpenMetadata,
  onOpenProfileModal,
  onOpenAcademicStyleModal,
  onEditorContextMenu,
  onEditEquation,
  onEditChart,
  onOpenCitationModal,
  onEditCitationRef,
  citationRulesRevision = 0,
  activeBlockIndex = 0,
  onCalculatedPageCount,
  formatPainterMode = 'off',
  onFormatPainterMouseApply,
  onFormatPainterShortcut,
}) => {
  const { pick, uiLocale } = useUiLocale();
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [replaceFeedback, setReplaceFeedback] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [followCursor, setFollowCursor] = useState(true);
  const pagedViewportRef = useRef<HTMLDivElement | null>(null);
  const measureProbeRef = useRef<HTMLDivElement | null>(null);
  const sheetRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});
  const [viewportWidthPx, setViewportWidthPx] = useState<number>(820);
  const [currentSheetIdx, setCurrentSheetIdx] = useState(0);
  const [sheetWidthMode, setSheetWidthMode] = useState<'fluid' | 'sheet'>(() => {
    try {
      return localStorage.getItem('scriptorium-editor-width-mode') === 'sheet' ? 'sheet' : 'fluid';
    } catch {
      return 'fluid';
    }
  });
  const toggleSheetWidthMode = () => {
    setSheetWidthMode((prev) => {
      const next = prev === 'fluid' ? 'sheet' : 'fluid';
      try {
        localStorage.setItem('scriptorium-editor-width-mode', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const isFluidSheet = sheetWidthMode === 'fluid';
  const railWidthClass = isFluidSheet
    ? view === 'split'
      ? 'max-w-full'
      : 'max-w-[1360px]'
    : 'max-w-[var(--editor-max-width,794px)]';

  const isAcademicMode = !!DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode)?.isAcademic;
  const showWebTitleBar = !isAcademicMode && !!onChangeDocTitle;
  const webTitleRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = webTitleRef.current;
    if (!el || !showWebTitleBar) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [meta.title, showWebTitleBar, view]);
  const academicCssVars = useMemo<React.CSSProperties>(() => {
    if (!isAcademicMode) return {};
    const t = activeProfile.typography;
    const h = activeProfile.headings;
    const bodyPt = t.fontSizePt;
    const h1Pt = t.h1SizePt ?? bodyPt + 2;
    const h2Pt = t.h2SizePt ?? bodyPt;
    const h3Pt = t.h3SizePt ?? bodyPt;
    const h4Pt = t.h4SizePt ?? bodyPt;
    const quoteStyle = resolveLongQuoteStyle(t);
    const quotePt = quoteStyle.sizePt;
    const numeralVariant =
      t.numeralStyle === 'tabular'
        ? 'tabular-nums'
        : t.numeralStyle === 'oldstyle'
        ? 'oldstyle-nums'
        : 'normal';

    return {
      '--acad-font-family': resolveAcademicFontCss(t.fontFamily),
      '--acad-heading-font-family': resolveAcademicFontCss(t.headingFontFamily || t.fontFamily),
      '--acad-body-pt': `${bodyPt}pt`,
      '--acad-h1-pt': `${h1Pt}pt`,
      '--acad-h2-pt': `${h2Pt}pt`,
      '--acad-h3-pt': `${h3Pt}pt`,
      '--acad-h4-pt': `${h4Pt}pt`,
      '--acad-quote-pt': `${quotePt}pt`,
      '--acad-line-height': String(t.lineSpacing),
      '--acad-first-indent-cm': `${t.firstLineIndentCm ?? 0}cm`,
      '--acad-para-space-before-pt': `${t.paragraphSpaceBeforePt ?? 0}pt`,
      '--acad-para-space-after-pt': `${t.paragraphSpaceAfterPt ?? 0}pt`,
      '--acad-default-align': t.defaultTextAlign || (activeProfile.standardFamily.startsWith('apa') ? 'left' : 'justify'),
      '--acad-quote-indent-cm': `${quoteStyle.indentCm}cm`,
      '--acad-quote-right-indent-cm': `${quoteStyle.rightIndentCm}cm`,
      '--acad-quote-line-height': String(quoteStyle.lineSpacing),
      '--acad-quote-align': quoteStyle.align,
      '--acad-quote-space-before-pt': `${quoteStyle.spaceBeforePt}pt`,
      '--acad-quote-space-after-pt': `${quoteStyle.spaceAfterPt}pt`,
      '--acad-body-letter-spacing': `${t.bodyLetterSpacingEm ?? 0}em`,
      '--acad-heading-letter-spacing': `${t.headingLetterSpacingEm ?? 0}em`,
      '--acad-hyphens': t.hyphensAuto === false ? 'manual' : 'auto',
      '--acad-text-wrap': t.textWrapPretty === false ? 'wrap' : 'pretty',
      '--acad-numeral-variant': numeralVariant,
      '--acad-measure-max': t.measureMaxCh && t.measureMaxCh > 0 ? `${t.measureMaxCh}ch` : 'none',
      '--acad-h1-weight': h.h1Bold ? '700' : '600',
      '--acad-h1-transform': h.h1Uppercase ? 'uppercase' : 'none',
      '--acad-h1-align': h.h1Centered ? 'center' : 'left',
      '--acad-unnumbered-h1-align': activeProfile.standardFamily.startsWith('abnt')
        ? 'center'
        : h.h1Centered
        ? 'center'
        : 'left',
      '--acad-h1-border': h.h1BorderBottom ? '1px solid var(--border-strong)' : 'none',
      '--acad-h1-before-pt': `${h.h1SpaceBeforePt ?? 12}pt`,
      '--acad-h1-after-pt': `${h.h1SpaceAfterPt ?? 6}pt`,
      '--acad-h2-before-pt': `${h.h2SpaceBeforePt ?? 10}pt`,
      '--acad-h2-after-pt': `${h.h2SpaceAfterPt ?? 4}pt`,
    } as React.CSSProperties;
  }, [isAcademicMode, activeProfile, editorSettings.editorFontFamily]);
  const acadExtraClasses = isAcademicMode
    ? `academic-styled ${
        activeProfile.typography.firstParaNoIndentAfterHeading ? 'acad-first-no-indent' : ''
      } ${activeProfile.typography.dropCapFirstParagraph ? 'acad-dropcap' : ''} ${
        activeProfile.headings.primarySectionNewPage ? 'acad-primary-newpage' : ''
      }`
    : activeProfile.headings.primarySectionNewPage
    ? 'acad-primary-newpage'
    : '';

  const syncedPreviewHtml = useMemo(() => syncCrossReferenceLabels(docHtml), [docHtml]);
  const sectionPrintMeta = useMemo(() => {
    const rawBlocks = extractTopLevelHtmlBlocks(syncedPreviewHtml);
    const descriptors = rawBlocks.map((blk) => ({
      tagName: blk.tagName,
      text: blk.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      isPageBreak:
        (blk.tagName === 'HR' || blk.tagName === 'DIV') &&
        (/data-type=["']page-break["']/i.test(blk.html) ||
          /class=["'][^"']*page-break-marker[^"']*["']/i.test(blk.html)),
    }));
    const plan = analyzeDocumentSectionStructure(descriptors);
    const firstH2Idx = descriptors.findIndex((b) => b.tagName === 'H2');
    return {
      primaryLevel: plan.primaryHeadingLevel,
      breakFirstH2: firstH2Idx !== -1 && plan.breakHeadingIndices.has(firstH2Idx),
    };
  }, [syncedPreviewHtml]);
  const indices = useMemo(() => extractDocumentIndices(syncedPreviewHtml), [syncedPreviewHtml]);
  const sortedRefs = useMemo(() => {
    const cited = extractCitedKeysFromHtml(docHtml);
    const libMap = new Map(citations.map((c) => [c.citeKey, c]));
    const used = Array.from(new Set(cited))
      .map((k) => libMap.get(k))
      .filter((x): x is CslReference => !!x);
    const list = used.length > 0 ? used : citations;
    return sortBibliography(list, projectConfig.citationStyle, cited);
  }, [docHtml, citations, projectConfig.citationStyle, citationRulesRevision]);

  const handleCount = (q: string) => {
    setFindQuery(q);
    setReplaceFeedback('');
    setMatchCount(q ? onCountMatches(q) : null);
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const count = onReplaceAll(findQuery, replaceText);
    setMatchCount(0);
    setReplaceFeedback(
      pick(`${count} ocorrência(s) substituída(s)`, `${count} occurrence(s) replaced`)
    );
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownOutput);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const runningHeadLabel = useMemo(() => {
    const short = (
      projectConfig.academicMeta.runningHeadShort ||
      activeProfile.pagination.runningHeadText ||
      meta.title ||
      ''
    )
      .toUpperCase()
      .slice(0, 50);
    if (activeProfile.pagination.runningHeadMode === 'apa7-professional') return short;
    if (activeProfile.pagination.runningHeadMode === 'apa6-prefix') return short;
    if (activeProfile.pagination.runningHeadMode === 'section-title') return meta.title;
    return '';
  }, [projectConfig.academicMeta.runningHeadShort, activeProfile, meta.title]);

  const zoomRatio = Math.max(0.5, Math.min(2, zoom / 100));
  const isLetterPaper = activeProfile.page.size === 'Letter';
  const paperDims = useMemo(() => getPaperDimensionsPx(activeProfile), [activeProfile]);
  const doubleSided = Boolean(activeProfile.pagination.doubleSided);
  const printConfig = useMemo(
    () => getPrintSheetConfig(activeProfile.page.size, doubleSided),
    [activeProfile.page.size, doubleSided]
  );
  const pagedLabels = uiLocale === 'en' ? DEFAULT_PAGED_LABELS_EN : DEFAULT_PAGED_LABELS_PT;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const styleId = 'scriptorium-print-page-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = printConfig.cssPageRule;
  }, [printConfig.cssPageRule]);

  const bibliographyEntriesHtml = useMemo(
    () =>
      sortedRefs.map((ref, idx) =>
        formatBibliographyEntryHtml(ref, projectConfig.citationStyle, idx + 1)
      ),
    [sortedRefs, projectConfig.citationStyle, citationRulesRevision]
  );

  const pagedBlocks = useMemo(
    () =>
      buildPagedBlocks({
        bodyHtml: syncedPreviewHtml,
        bibliographyEntriesHtml,
        referencesHeading: pagedLabels.references,
        contentWidthPx: paperDims.contentWidthPx,
        profile: activeProfile,
        shouldAutoNumberSections: numberedSections,
        omitDocumentTitle: isAcademicMode ? undefined : false,
      }),
    [
      syncedPreviewHtml,
      bibliographyEntriesHtml,
      pagedLabels.references,
      paperDims.contentWidthPx,
      activeProfile,
      numberedSections,
      isAcademicMode,
    ]
  );

  const showPagedActive = (view === 'preview' || view === 'split') && previewKind === 'paged';

  useEffect(() => {
    if (!showPagedActive) return;
    const vp = pagedViewportRef.current;
    if (!vp) return;
    const updateWidth = () => {
      if (vp.clientWidth > 0) setViewportWidthPx(vp.clientWidth);
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateWidth);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [showPagedActive, view]);

  useLayoutEffect(() => {
    if (!showPagedActive) return;
    const probe = measureProbeRef.current;
    if (!probe) return;
    const nextHeights: Record<string, number> = {};
    const children = probe.querySelectorAll<HTMLElement>('[data-paged-block-id]');
    children.forEach((el) => {
      const id = el.getAttribute('data-paged-block-id');
      if (id) {
        const h = Math.ceil(el.getBoundingClientRect().height);
        if (h > 0) nextHeights[id] = h;
      }
    });
    setMeasuredHeights((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(nextHeights);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((k) => Math.abs((prev[k] || 0) - nextHeights[k]) <= 1)
      ) {
        return prev;
      }
      return nextHeights;
    });
  }, [showPagedActive, pagedBlocks, academicCssVars, numberedSections, activeProfile]);

  const effectiveLineHeightPx = Math.round(
    (activeProfile.typography.fontSizePt || 12) *
      (96 / 72) *
      Math.max(1.15, activeProfile.typography.lineSpacing || 1.5)
  );

  const rawBodyPages = useMemo(
    () =>
      paginateBlocksToPages(pagedBlocks, paperDims.contentHeightPx, measuredHeights, {
        widowOrphanControl: activeProfile.pagination.widowOrphanControl,
        allowIntraBlockSplit: true,
        lineHeightPx: effectiveLineHeightPx,
      }),
    [
      pagedBlocks,
      paperDims.contentHeightPx,
      measuredHeights,
      activeProfile.pagination.widowOrphanControl,
      effectiveLineHeightPx,
    ]
  );

  const hasCoverSheet = activeProfile.cover.enabled;
  const hasPreTextualSheet = Boolean(
    (isAcademicMode &&
      (activeProfile.cover.includeSpine ||
        Boolean(projectConfig.academicMeta.errata?.trim()) ||
        resolveIncludeTitlePage(activeProfile.cover) ||
        activeProfile.cover.includeApprovalSheet ||
        Boolean(projectConfig.academicMeta.dedication?.trim()) ||
        Boolean(projectConfig.academicMeta.acknowledgments?.trim()) ||
        Boolean(projectConfig.academicMeta.epigraph?.trim()))) ||
      (activeProfile.cover.includeAbstract &&
        (projectConfig.academicMeta.abstractPt || projectConfig.academicMeta.abstractEn)) ||
      (activeProfile.cover.includeToc && indices.toc.length > 0) ||
      (activeProfile.cover.includeListOfFigures && indices.figures.length > 0) ||
      (activeProfile.cover.includeListOfTables && indices.tables.length > 0) ||
      (activeProfile.cover.includeListOfAcronyms &&
        (projectConfig.academicMeta.acronyms || []).some((a) => a.acronym.trim().length > 0)) ||
      (activeProfile.cover.includeListOfSymbols &&
        (projectConfig.academicMeta.symbols || []).some((s) => s.symbol.trim().length > 0))
  );

  const { preTextualPages, bodyPages, hasCoverVerso, sheetNumberings, pageMaps } = useMemo(() => {
    const shortTitle =
      projectConfig.academicMeta.runningHeadShort ||
      activeProfile.pagination.runningHeadText ||
      '';
    const docTitle = meta.title || '';
    const coverVerso = doubleSided && hasCoverSheet;

    if (!hasPreTextualSheet) {
      const startBodyPhysical = (hasCoverSheet ? 1 : 0) + (coverVerso ? 1 : 0) + 1;
      const duplexBodyPages = insertBlankVersoPagesForDuplex(
        rawBodyPages,
        startBodyPhysical,
        doubleSided,
        { ensureStartOdd: true, breakOddOnForceNewPage: true }
      );
      const blankBodyIndices = new Set<number>();
      duplexBodyPages.forEach((p, idx) => {
        if (p.isBlankVerso) blankBodyIndices.add(idx);
      });
      const nums = buildSheetNumbering({
        hasCover: hasCoverSheet,
        hasPreTextual: false,
        preTextualPageCount: 0,
        bodyPageCount: duplexBodyPages.length,
        profile: activeProfile,
        shortTitle,
        docTitle,
        doubleSided,
        hasLeadingCoverVerso: coverVerso,
        blankBodyPageIndices: blankBodyIndices,
      });
      const maps = computeDocumentPageMaps({
        bodyPages: duplexBodyPages,
        bodySheetNumberings: nums.filter((s) => s.kind === 'body'),
      });
      return {
        preTextualPages: [],
        bodyPages: duplexBodyPages,
        hasCoverVerso: coverVerso,
        sheetNumberings: nums,
        pageMaps: maps,
      };
    }

    // Pass 1: estimate pre-textual & body page counts (with duplex blank versos) to lock page numbers
    const draftPreBlocks = buildPreTextualBlocks({
      profile: activeProfile,
      academicMeta: projectConfig.academicMeta,
      indices,
      pageMaps: { tocPageMap: {}, figurePageMap: {}, tablePageMap: {}, sourceBlockToBodyPageIdx: {} },
      labels: pagedLabels,
      contentWidthPx: paperDims.contentWidthPx,
      docTitle: meta.title,
      docAuthor: meta.author,
      includeFormalFrontMatter: isAcademicMode,
    });
    const draftPrePages = paginateBlocksToPages(draftPreBlocks, paperDims.contentHeightPx, undefined, {
      widowOrphanControl: true,
      allowIntraBlockSplit: true,
      lineHeightPx: 22,
    });

    const startBodyPhysical =
      (hasCoverSheet ? 1 : 0) + (coverVerso ? 1 : 0) + draftPrePages.length + 1;
    const duplexBodyPages = insertBlankVersoPagesForDuplex(
      rawBodyPages,
      startBodyPhysical,
      doubleSided,
      { ensureStartOdd: true, breakOddOnForceNewPage: true }
    );
    const blankBodyIndices = new Set<number>();
    duplexBodyPages.forEach((p, idx) => {
      if (p.isBlankVerso) blankBodyIndices.add(idx);
    });

    const finalNums = buildSheetNumbering({
      hasCover: hasCoverSheet,
      hasPreTextual: true,
      preTextualPageCount: draftPrePages.length,
      bodyPageCount: duplexBodyPages.length,
      profile: activeProfile,
      shortTitle,
      docTitle,
      doubleSided,
      hasLeadingCoverVerso: coverVerso,
      blankBodyPageIndices: blankBodyIndices,
    });
    const bodySheetNums = finalNums.filter((s) => s.kind === 'body');
    const finalMaps = computeDocumentPageMaps({
      bodyPages: duplexBodyPages,
      bodySheetNumberings: bodySheetNums,
    });

    const finalPreBlocks = buildPreTextualBlocks({
      profile: activeProfile,
      academicMeta: projectConfig.academicMeta,
      indices,
      pageMaps: finalMaps,
      labels: pagedLabels,
      contentWidthPx: paperDims.contentWidthPx,
      docTitle: meta.title,
      docAuthor: meta.author,
      includeFormalFrontMatter: isAcademicMode,
    });
    const finalPrePages = paginateBlocksToPages(finalPreBlocks, paperDims.contentHeightPx, undefined, {
      widowOrphanControl: true,
      allowIntraBlockSplit: true,
      lineHeightPx: 22,
    });

    return {
      preTextualPages: finalPrePages,
      bodyPages: duplexBodyPages,
      hasCoverVerso: coverVerso,
      sheetNumberings: finalNums,
      pageMaps: finalMaps,
    };
  }, [
    doubleSided,
    hasCoverSheet,
    hasPreTextualSheet,
    isAcademicMode,
    rawBodyPages,
    activeProfile,
    projectConfig.academicMeta,
    meta.title,
    meta.author,
    indices,
    pagedLabels,
    paperDims.contentWidthPx,
    paperDims.contentHeightPx,
  ]);

  const postTextualPages = useMemo(() => {
    if (!isAcademicMode) return [];
    const postBlocks = buildPostTextualBlocks({
      profile: activeProfile,
      academicMeta: projectConfig.academicMeta,
      labels: pagedLabels,
      contentWidthPx: paperDims.contentWidthPx,
      docHtml,
      bodyPages,
      bodySheetNumberings: sheetNumberings.filter((s) => s.kind === 'body'),
    });
    if (postBlocks.length === 0) return [];
    const rawPost = paginateBlocksToPages(postBlocks, paperDims.contentHeightPx, undefined, {
      widowOrphanControl: true,
      allowIntraBlockSplit: true,
      lineHeightPx: 22,
    });
    const startPostPhysical = sheetNumberings.length + 1;
    return insertBlankVersoPagesForDuplex(rawPost, startPostPhysical, doubleSided, {
      ensureStartOdd: true,
      breakOddOnForceNewPage: true,
    });
  }, [
    isAcademicMode,
    activeProfile,
    projectConfig.academicMeta,
    pagedLabels,
    paperDims.contentWidthPx,
    paperDims.contentHeightPx,
    docHtml,
    bodyPages,
    sheetNumberings,
    doubleSided,
  ]);

  const totalSheetCount = sheetNumberings.length + postTextualPages.length;

  useEffect(() => {
    if (showPagedActive) {
      onCalculatedPageCount?.(totalSheetCount);
    }
  }, [showPagedActive, totalSheetCount, onCalculatedPageCount]);

  useEffect(() => {
    if (currentSheetIdx >= totalSheetCount) {
      setCurrentSheetIdx(Math.max(0, totalSheetCount - 1));
    }
  }, [currentSheetIdx, totalSheetCount]);

  const jumpToSheet = (index: number) => {
    const clamped = Math.max(0, Math.min(totalSheetCount - 1, index));
    setCurrentSheetIdx(clamped);
    sheetRefs.current[clamped]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Sync Split View paged preview with cursor's block in ProseMirror
  const activeBodyPageIdx = pageMaps.sourceBlockToBodyPageIdx[activeBlockIndex] ?? null;
  const activeCursorSheetIdx =
    activeBodyPageIdx !== null
      ? (hasCoverSheet ? 1 : 0) + preTextualPages.length + activeBodyPageIdx
      : null;

  useEffect(() => {
    if (view !== 'split' || !showPagedActive || !followCursor) return;
    if (activeCursorSheetIdx === null) return;
    setCurrentSheetIdx(activeCursorSheetIdx);
    sheetRefs.current[activeCursorSheetIdx]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [view, showPagedActive, followCursor, activeCursorSheetIdx]);

  const handlePreTextualNavClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const targetEl = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-toc-heading-index], [data-toc-figure-id], [data-toc-table-id]'
    );
    if (!targetEl) return;

    let targetBlock: (typeof pagedBlocks)[number] | undefined;
    const hAttr = targetEl.getAttribute('data-toc-heading-index');
    const figAttr = targetEl.getAttribute('data-toc-figure-id');
    const tblAttr = targetEl.getAttribute('data-toc-table-id');

    if (hAttr !== null) {
      const hIdx = Number(hAttr);
      targetBlock = pagedBlocks.find((b) => b.headingIndex === hIdx);
    } else if (figAttr) {
      targetBlock = pagedBlocks.find((b) => b.figureId === figAttr);
    } else if (tblAttr) {
      targetBlock = pagedBlocks.find((b) => b.tableId === tblAttr);
    }

    if (targetBlock && typeof targetBlock.sourceBlockIndex === 'number') {
      const bodyIdx = pageMaps.sourceBlockToBodyPageIdx[targetBlock.sourceBlockIndex];
      if (typeof bodyIdx === 'number') {
        const sheetIdx = (hasCoverSheet ? 1 : 0) + preTextualPages.length + bodyIdx;
        jumpToSheet(sheetIdx);
      }
      pmRef.current?.scrollToBlockIndex(targetBlock.sourceBlockIndex);
    }
  };

  const fitScale = Math.min(1, Math.max(0.45, (viewportWidthPx - 40) / paperDims.paperWidthPx));
  const effectivePaperZoom = zoomRatio * fitScale;

  const pagedPaperClass =
    theme === 'soft-gray'
      ? 'bg-[#E2E5E9] text-[#16181D] border-[#B8BDC5]'
      : theme === 'high-contrast'
      ? 'bg-white text-black border-2 border-black'
      : 'bg-white text-slate-900 border-slate-300';

  return (
    <main
      data-has-paged-preview={showPagedActive ? 'true' : undefined}
      className="flex-1 min-w-0 flex flex-col overflow-hidden relative print-flow-container"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIsDragOver(true);
        }
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Search & Replace Bar (srBar) */}
      {srOpen && (
        <div
          id="srBar"
          className="flex flex-wrap items-center gap-2 px-4 py-2 border-b text-sm shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
            <label htmlFor="srFindInput" className="sr-only">
              {pick('Procurar texto', 'Find text')}
            </label>
            <input
              id="srFindInput"
              type="text"
              value={findQuery}
              onChange={(e) => handleCount(e.target.value)}
              placeholder={pick('Procurar no texto…', 'Find in document…')}
              autoFocus
              className="px-2 py-1 rounded border text-sm w-44"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Replace className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
            <label htmlFor="srReplaceInput" className="sr-only">
              {pick('Substituir por', 'Replace with')}
            </label>
            <input
              id="srReplaceInput"
              type="text"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder={pick('Substituir por…', 'Replace with…')}
              className="px-2 py-1 rounded border text-sm w-44"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={!findQuery}
            className="px-2.5 py-1 rounded font-medium border text-sm cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent-ink)',
              borderColor: 'var(--accent-ink)',
              color: '#FFFFFF',
            }}
          >
            {pick('Substituir tudo', 'Replace all')}
          </button>

          {matchCount !== null && (
            <span className="font-code text-[14px] text-[var(--text-muted)]">
              {pick(`${matchCount} ocorrência(s)`, `${matchCount} match(es)`)}
            </span>
          )}
          {replaceFeedback && (
            <span className="font-code text-[14px] text-[var(--ok-ink)]">{replaceFeedback}</span>
          )}

          <button
            type="button"
            onClick={onCloseSr}
            aria-label={pick('Fechar barra de procura', 'Close find bar')}
            className="ml-auto p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Drag & drop overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--bg-canvas)]/90 border-2 border-dashed border-[var(--accent-ink)] m-3 rounded-lg pointer-events-none">
          <div className="text-center">
            <p className="font-editorial-display text-lg font-semibold text-[var(--accent-ink)]">
              {pick(
                'Largue o ficheiro Markdown (.md) para importar',
                'Drop a Markdown (.md) file to import'
              )}
            </p>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              {pick(
                'O front matter YAML e o corpo serão carregados no editor.',
                'YAML front matter and body will be loaded into the editor.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* Split / Editor / Preview Container */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden print-flow-container">
        {/* WYSIWYG A4 ProseMirror Area */}
        <div
          className={`editor-wysiwyg-pane flex-1 min-w-0 flex flex-col overflow-hidden print-flow-container ${
            view === 'split' ? 'h-1/2 md:h-auto' : ''
          } ${view === 'preview' ? 'hidden' : ''}`}
        >
          {/* Discreet, paper-aligned section isolation bar above the scroll area (never overlaps paper text) */}
          {isolatedSectionTitle && onExitIsolation && (
            <div className={`shrink-0 pt-2 pb-0.5 print:hidden ${view === 'split' ? 'px-2 sm:px-3' : 'px-2.5 sm:px-4'}`}>
              <div
                data-testid="section-isolation-banner"
                title={pick(
                  'Apenas esta secção está visível no editor. O documento completo, a estrutura à esquerda e a exportação permanecem intactos.',
                  'Only this section is shown in the editor. The full document, left outline, and exports remain intact.'
                )}
                className={`${railWidthClass} mx-auto px-3 py-1 rounded-md border flex items-center justify-between gap-3 text-sm`}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-surface) 88%, var(--accent-soft))',
                  borderColor: 'color-mix(in srgb, var(--accent-ink) 30%, var(--border-hairline))',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Eye className="w-3.5 h-3.5 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
                  <span className="text-[14px] font-medium text-[var(--accent-ink)] shrink-0">
                    {pick('Secção isolada', 'Isolated section')}
                  </span>
                  <span aria-hidden="true" className="text-[var(--text-subtle)] shrink-0">
                    ·
                  </span>
                  <span className="font-medium text-[var(--text-ink)] truncate">
                    {isolatedSectionTitle}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="exit-section-isolation-btn"
                  onClick={onExitIsolation}
                  aria-label={pick('Mostrar documento completo', 'Show full document')}
                  title={pick('Mostrar documento completo (Esc)', 'Show full document (Esc)')}
                  className="px-2 py-0.5 rounded text-[14px] font-medium cursor-pointer shrink-0 inline-flex items-center gap-1 text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] transition-colors"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  <span>{pick('Mostrar tudo', 'Show all')}</span>
                  <kbd className="hidden sm:inline text-[13px] font-mono text-[var(--text-subtle)] ml-0.5">
                    Esc
                  </kbd>
                </button>
              </div>
            </div>
          )}

          <div
            className={`editor-scroll-canvas flex-1 min-h-0 overflow-y-auto ${
              view === 'split' ? 'px-2 sm:px-3 py-2.5' : 'px-2.5 sm:px-4 py-3'
            }`}
          >
            {/* Quiet unboxed metadata & profile strip aligned to sheet width */}
            <div
              className={`${railWidthClass} mx-auto mb-2.5 editor-meta-strip text-sm text-[var(--text-subtle)] print:hidden`}
            >
              <div className="editor-meta-info">
                <span className="shrink-0">{meta.category || pick('Geral', 'General')}</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0">
                  {activeProfile.shortName} ({activeProfile.page.size})
                </span>
                {isAcademicMode && activeAcademicStyle && (
                  <>
                    <span aria-hidden="true" className="shrink-0">·</span>
                    <span
                      className="truncate max-w-[210px] 2xl:max-w-[280px]"
                      title={activeAcademicStyle.description}
                    >
                      {activeAcademicStyle.name}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0">
                  {projectConfig.orthography === 'ao90'
                    ? 'pt-PT · AO90'
                    : pick('pt-PT · Pré-AO90', 'pt-PT · Pre-AO90')}
                </span>
                {meta.tags.length > 0 && (
                  <span className="editor-meta-tags truncate max-w-[260px]" title={meta.tags.join(', ')}>
                    <span aria-hidden="true" className="mr-2">·</span>
                    {meta.tags.join(', ')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                {isAcademicMode && onOpenAcademicStyleModal && (
                  <button
                    type="button"
                    onClick={onOpenAcademicStyleModal}
                    className="text-sm font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {pick('Estilos & Fontes', 'Styles & Fonts')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenProfileModal}
                  className="text-sm font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {pick('Capa & Perfil', 'Cover & Profile')}
                </button>
                <button
                  type="button"
                  onClick={onOpenMetadata}
                  className="text-sm font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {pick('Editar metadados', 'Edit metadata')}
                </button>
                <span aria-hidden="true" className="text-[var(--border-strong)] select-none">|</span>
                <button
                  type="button"
                  data-testid="toggle-sheet-width-btn"
                  onClick={toggleSheetWidthMode}
                  title={
                    isFluidSheet
                      ? pick(
                          'Largura responsiva ativa — clique para fixar na largura de folha configurada nas Definições',
                          'Responsive width active — click to switch to fixed sheet width from Settings'
                        )
                      : pick(
                          'Largura fixa de folha ativa — clique para expandir fluidamente ao espaço disponível',
                          'Fixed sheet width active — click to expand fluidly to available space'
                        )
                  }
                  className="inline-flex items-center gap-1 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--accent-ink)] cursor-pointer whitespace-nowrap transition-colors"
                >
                  {isFluidSheet ? (
                    <>
                      <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Folha', 'Sheet')}</span>
                    </>
                  ) : (
                    <>
                      <MoveHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Fluida', 'Fluid')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div
              lang={uiLocale === 'en' ? 'en' : 'pt'}
              data-primary-level={sectionPrintMeta.primaryLevel}
              data-break-first-h2={sectionPrintMeta.breakFirstH2 ? 'true' : 'false'}
              style={
                {
                  zoom: zoomRatio,
                  '--editor-font-family': resolveFontFamilyCss(editorSettings.editorFontFamily),
                  '--editor-font-size': `${editorSettings.editorFontSizePx}px`,
                  '--editor-line-height': String(editorSettings.editorLineHeight),
                  '--editor-max-width': `${editorSettings.editorMaxWidthPx}px`,
                  ...academicCssVars,
                } as React.CSSProperties
              }
            >
              <div
                className={
                  showWebTitleBar
                    ? `editor-paper-shell ${isFluidSheet ? 'is-fluid' : ''} ${view === 'split' ? 'split-view' : ''}`
                    : undefined
                }
              >
                {showWebTitleBar && (
                  <div
                    className={`editor-title-sheet ${isFluidSheet ? 'is-fluid' : ''} ${view === 'split' ? 'split-view' : ''}`}
                  >
                    <textarea
                      ref={webTitleRef}
                      rows={1}
                      data-testid="web-doc-title-input"
                      aria-label={pick('Título do documento', 'Document title')}
                      placeholder={pick('Título do documento…', 'Document title…')}
                      value={meta.title}
                      onChange={(e) => onChangeDocTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          pmRef.current?.focus();
                        }
                      }}
                      className="editor-title-input"
                    />
                  </div>
                )}
                <ProseMirrorEditor
                  ref={pmRef}
                  initialHtml={initialHtml}
                  focusMode={focusMode}
                  isolatedRange={isolatedRange}
                  numberedSections={numberedSections}
                  isAbntNumbering={
                    isAcademicMode &&
                    (activeProfile.standardFamily === 'abnt2024' ||
                      activeProfile.standardFamily === 'abnt2011')
                  }
                  spellcheckEnabled={editorSettings.spellcheckEnabled}
                  inlineIssueHighlights={editorSettings.inlineIssueHighlights}
                  issues={issues}
                  citations={citations}
                  citationStyle={projectConfig.citationStyle}
                  citationRulesRevision={citationRulesRevision}
                  onDocChange={onDocChange}
                  onSelectionContext={onSelectionContext}
                  onContextMenu={onEditorContextMenu}
                  onEditEquation={onEditEquation}
                  onEditChart={onEditChart}
                  onOpenCitationModal={onOpenCitationModal}
                  onEditCitationRef={onEditCitationRef}
                  formatPainterMode={formatPainterMode}
                  onFormatPainterMouseApply={onFormatPainterMouseApply}
                  onFormatPainterShortcut={onFormatPainterShortcut}
                  className={`editor-page ${isFluidSheet ? 'is-fluid' : ''} ${showWebTitleBar ? 'has-top-title' : ''} ${acadExtraClasses} ${
                    numberedSections ? 'numbered' : ''
                  } ${focusMode ? 'focus-mode' : ''} ${view === 'split' ? 'split-view' : ''}`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Preview Area: Paged Academic View OR Markdown GFM */}
        {(view === 'preview' || view === 'split') && (
          <section
            aria-label={pick('Pré-visualização do Documento', 'Document Preview')}
            className={`print-flow-container flex flex-col overflow-hidden print:border-0 ${
              view === 'split'
                ? 'w-full md:w-1/2 h-1/2 md:h-auto border-t md:border-t-0 md:border-l'
                : 'w-full flex-1 md:border-l'
            }`}
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="flex items-center justify-between px-4 py-2 border-b text-sm shrink-0 print:hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onPreviewKindChange('paged')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border text-sm font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      previewKind === 'paged' ? 'var(--accent-ink)' : 'transparent',
                    borderColor:
                      previewKind === 'paged' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: previewKind === 'paged' ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" /> {pick('Vista Paginada', 'Paged View')}
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewKindChange('markdown')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border text-sm font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      previewKind === 'markdown' ? 'var(--accent-ink)' : 'transparent',
                    borderColor:
                      previewKind === 'markdown' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: previewKind === 'markdown' ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  <FileCode2 className="w-3.5 h-3.5" /> Markdown &amp; YAML
                </button>
              </div>

              {previewKind === 'paged' ? (
                <span className="text-[14px] font-code text-[var(--text-muted)]">
                  {isLetterPaper
                    ? 'US Letter (21,59 × 27,94 cm)'
                    : 'A4 (21,0 × 29,7 cm)'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-sm cursor-pointer hover:bg-[var(--bg-elevated)]"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {copiedMd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--ok-ink)]" />
                      <span>{pick('Copiado', 'Copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{pick('Copiar Markdown', 'Copy Markdown')}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {previewKind === 'markdown' ? (
              <pre
                className="flex-1 overflow-auto p-5 font-code text-[14.5px] leading-relaxed whitespace-pre-wrap"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-ink)' }}
              >
                {markdownOutput}
              </pre>
            ) : (
              <div className="flex-1 flex flex-col min-h-0 print-flow-container">
                {/* Page Navigator Strip */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 border-b text-[14px] shrink-0 print:hidden"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentSheetIdx <= 0}
                      onClick={() => jumpToSheet(currentSheetIdx - 1)}
                      aria-label={pick('Página anterior', 'Previous page')}
                      className="p-1 rounded border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-code font-medium text-[var(--text-ink)]">
                      {pick('Página', 'Page')} {Math.min(currentSheetIdx + 1, totalSheetCount)}{' '}
                      {pick('de', 'of')} {totalSheetCount}
                    </span>
                    <button
                      type="button"
                      disabled={currentSheetIdx >= totalSheetCount - 1}
                      onClick={() => jumpToSheet(currentSheetIdx + 1)}
                      aria-label={pick('Próxima página', 'Next page')}
                      className="p-1 rounded border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {view === 'split' && (
                      <button
                        type="button"
                        onClick={() => setFollowCursor((v) => !v)}
                        aria-pressed={followCursor}
                        className="px-2 py-0.5 rounded border text-[13.5px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: followCursor ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          borderColor: followCursor ? 'var(--accent-ink)' : 'var(--border-hairline)',
                          color: followCursor ? 'var(--accent-ink)' : 'var(--text-muted)',
                        }}
                        title={pick(
                          'Sincronizar folha visível com a posição do cursor no editor',
                          'Sync visible sheet with editor cursor position'
                        )}
                      >
                        {pick('Seguir cursor', 'Follow cursor')}
                      </button>
                    )}
                    <select
                      aria-label={pick('Ir para página', 'Jump to page')}
                      value={currentSheetIdx}
                      onChange={(e) => jumpToSheet(Number(e.target.value))}
                      className="px-2 py-0.5 rounded border text-[14px] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-ink)',
                      }}
                    >
                      {sheetNumberings.map((sh, i) => (
                        <option key={sh.sheetIndex} value={i}>
                          {sh.kind === 'cover'
                            ? `${pick('Pág.', 'Page')} ${i + 1} — ${pick('Capa', 'Cover')}`
                            : sh.kind === 'pre-textual'
                            ? `${pick('Pág.', 'Page')} ${i + 1} — ${pick('Pré-textuais', 'Front Matter')}${sh.pageNumberLabel ? ` (${sh.pageNumberLabel})` : ''}`
                            : `${pick('Pág.', 'Page')} ${i + 1} — ${pick('Corpo', 'Body')}${sh.pageNumberLabel ? ` (${sh.pageNumberLabel})` : ''}`}
                        </option>
                      ))}
                      {postTextualPages.map((_, pIdx) => {
                        const i = sheetNumberings.length + pIdx;
                        const bodyNums = sheetNumberings.filter((s) => s.kind === 'body');
                        const lastBodyNum = Number(bodyNums[bodyNums.length - 1]?.pageNumberLabel || bodyPages.length);
                        const lbl = Number.isFinite(lastBodyNum) ? String(lastBodyNum + pIdx + 1) : '';
                        return (
                          <option key={`post-opt-${pIdx}`} value={i}>
                            {`${pick('Pág.', 'Page')} ${i + 1} — ${pick('Pós-textuais', 'Post-textual')}${lbl ? ` (${lbl})` : ''}`}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* Off-screen exact-width DOM measurement probe */}
                <div
                  ref={measureProbeRef}
                  aria-hidden="true"
                  className="print:hidden"
                  style={{
                    position: 'fixed',
                    left: '-99999px',
                    top: 0,
                    visibility: 'hidden',
                    pointerEvents: 'none',
                    width: `${paperDims.contentWidthPx}px`,
                    fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                    fontSize: `${activeProfile.typography.fontSizePt}pt`,
                    lineHeight: activeProfile.typography.lineSpacing,
                  }}
                >
                  <div
                    className={`prose-paged ${
                      isAcademicMode && activeProfile.typography.firstParaNoIndentAfterHeading
                        ? 'acad-first-no-indent'
                        : ''
                    } ${
                      isAcademicMode && activeProfile.typography.dropCapFirstParagraph
                        ? 'acad-dropcap'
                        : ''
                    }`}
                    style={academicCssVars}
                  >
                    {pagedBlocks
                      .filter((b) => !b.isPageBreak)
                      .map((b) => (
                        <div
                          key={b.id}
                          data-paged-block-id={b.id}
                          data-block-tag={b.tagName}
                          className="flow-root"
                          dangerouslySetInnerHTML={{ __html: b.html }}
                        />
                      ))}
                  </div>
                </div>

                {/* Scrollable Virtual Paper Sheets */}
                <div
                  ref={pagedViewportRef}
                  onScroll={() => {
                    const vp = pagedViewportRef.current;
                    if (!vp) return;
                    const vpTop = vp.getBoundingClientRect().top;
                    let closestIdx = 0;
                    let bestDist = Infinity;
                    sheetRefs.current.forEach((el, idx) => {
                      if (!el) return;
                      const dist = Math.abs(el.getBoundingClientRect().top - vpTop - 24);
                      if (dist < bestDist) {
                        bestDist = dist;
                        closestIdx = idx;
                      }
                    });
                    setCurrentSheetIdx(closestIdx);
                  }}
                  className="flex-1 overflow-y-auto overflow-x-auto p-5 print-flow-container"
                >
                  <div
                    className="space-y-6 mx-auto prose-paged-document"
                    style={
                      {
                        width: `${paperDims.paperWidthPx}px`,
                        zoom: effectivePaperZoom,
                        '--print-sheet-width': `${printConfig.widthMm}mm`,
                        '--print-sheet-height': `${printConfig.heightMm}mm`,
                      } as React.CSSProperties
                    }
                  >
                    {/* Cover Sheet */}
                    {hasCoverSheet && (() => {
                      const sheetMeta = sheetNumberings[0];
                      const side = sheetMeta?.side || 'odd';
                      const margins = getSheetMarginsPx(paperDims, side, doubleSided);
                      const outerPos = sheetMeta?.outerNumberPosition || sheetMeta?.numberPosition || 'top-right';
                      return (
                        <div
                          ref={(el) => {
                            sheetRefs.current[0] = el;
                          }}
                          data-paged-sheet="cover"
                          data-page-side={side}
                          className={`mx-auto border shadow-md flex flex-col justify-between ${pagedPaperClass}`}
                          style={{
                            width: `${paperDims.paperWidthPx}px`,
                            minHeight: `${paperDims.paperHeightPx}px`,
                            padding: `${paperDims.marginTopPx}px ${margins.right}px ${paperDims.marginBottomPx}px ${margins.left}px`,
                            fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                            fontSize: `${activeProfile.typography.fontSizePt}pt`,
                            lineHeight: activeProfile.typography.lineSpacing,
                          }}
                        >
                          <div>
                            <div className="flex items-center justify-between text-[10pt] text-slate-500 mb-4 min-h-[18px]">
                              <span>
                                {outerPos === 'top-left'
                                  ? sheetMeta?.pageNumberLabel || ''
                                  : sheetMeta?.runningHeadLabel || ''}
                              </span>
                              <span>
                                {outerPos === 'top-left'
                                  ? sheetMeta?.runningHeadLabel || ''
                                  : outerPos === 'top-right'
                                  ? sheetMeta?.pageNumberLabel || ''
                                  : ''}
                              </span>
                            </div>

                            {(() => {
                              const insigCfg = resolveInsigniaConfig(activeProfile.cover);
                              const headerCfg = resolveCoverHeaderConfig(activeProfile, projectConfig.academicMeta);
                              const headerAlignClass =
                                headerCfg.align === 'left'
                                  ? 'text-left'
                                  : headerCfg.align === 'right'
                                  ? 'text-right'
                                  : 'text-center';
                              const headerLinesEl = headerCfg.lines.length > 0 && (
                                <div
                                  className={`${headerAlignClass} ${headerCfg.uppercase ? 'uppercase' : ''}`}
                                  style={{
                                    fontSize: `${headerCfg.fontSizePt}pt`,
                                    lineHeight: headerCfg.lineSpacing,
                                  }}
                                >
                                  {headerCfg.lines.map((line, i) => (
                                    <div key={i} className={i === 0 ? 'font-bold tracking-wide' : 'font-normal'}>
                                      {line}
                                    </div>
                                  ))}
                                </div>
                              );

                              return (
                                <div style={{ marginTop: `${headerCfg.topOffsetCm}cm` }}>
                                  {activeProfile.cover.insigniaLayout === 'national-center-inst-left' ? (
                                    <div className="space-y-3 mb-4">
                                      {activeProfile.cover.countryInsigniaDataUrl && (
                                        <div className="flex justify-center">
                                          <img
                                            src={activeProfile.cover.countryInsigniaDataUrl}
                                            alt={pick('Insígnia Nacional', 'National Emblem')}
                                            style={{ height: `${insigCfg.countryHeightCm}cm` }}
                                            className="w-auto object-contain"
                                          />
                                        </div>
                                      )}
                                      <div
                                        className="flex items-center"
                                        style={{ gap: `${insigCfg.gapCm}cm` }}
                                      >
                                        {activeProfile.cover.institutionInsigniaDataUrl && (
                                          <img
                                            src={activeProfile.cover.institutionInsigniaDataUrl}
                                            alt={pick('Insígnia Institucional', 'Institutional Emblem')}
                                            style={{ height: `${insigCfg.institutionHeightCm}cm` }}
                                            className="w-auto object-contain shrink-0"
                                          />
                                        )}
                                        <div className="flex-1 min-w-0">{headerLinesEl}</div>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      {(activeProfile.cover.countryInsigniaDataUrl ||
                                        activeProfile.cover.institutionInsigniaDataUrl) && (
                                        <div
                                          className={`mb-4 ${
                                            activeProfile.cover.insigniaLayout === 'split-top'
                                              ? 'flex items-center justify-between'
                                              : activeProfile.cover.insigniaLayout === 'left-header'
                                              ? 'flex items-center'
                                              : 'flex flex-col items-center'
                                          }`}
                                          style={{ gap: `${insigCfg.gapCm}cm` }}
                                        >
                                          {activeProfile.cover.countryInsigniaDataUrl && (
                                            <img
                                              src={activeProfile.cover.countryInsigniaDataUrl}
                                              alt={pick('Insígnia Nacional', 'National Emblem')}
                                              style={{ height: `${insigCfg.countryHeightCm}cm` }}
                                              className="w-auto object-contain shrink-0"
                                            />
                                          )}
                                          {activeProfile.cover.institutionInsigniaDataUrl && (
                                            <img
                                              src={activeProfile.cover.institutionInsigniaDataUrl}
                                              alt={pick('Insígnia Institucional', 'Institutional Emblem')}
                                              style={{ height: `${insigCfg.institutionHeightCm}cm` }}
                                              className="w-auto object-contain shrink-0"
                                            />
                                          )}
                                          {activeProfile.cover.insigniaLayout === 'left-header' && (
                                            <div className="flex-1 min-w-0">{headerLinesEl}</div>
                                          )}
                                        </div>
                                      )}
                                      {activeProfile.cover.insigniaLayout !== 'left-header' && (
                                        <div style={{ marginTop: `${activeProfile.cover.upperGapCm || 0}cm` }}>
                                          {headerLinesEl}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                              );
                            })()}
                          </div>

                          <div className="text-center my-auto space-y-3">
                            <h1
                              className="font-bold"
                              style={{
                                fontSize: `${
                                  activeProfile.typography.coverTitleSizePt ??
                                  activeProfile.typography.fontSizePt + 2
                                }pt`,
                              }}
                            >
                              {meta.title || pick('Sem título', 'Untitled')}
                            </h1>
                            {meta.subtitle && <p className="text-sm text-slate-600">{meta.subtitle}</p>}
                            {(() => {
                              const headerCfg = resolveCoverHeaderConfig(activeProfile, projectConfig.academicMeta);
                              return (
                                headerCfg.showAuthorOnCover && (
                                  <div
                                    className="pt-4 font-medium"
                                    style={{ fontSize: `${headerCfg.authorFontSizePt}pt` }}
                                  >
                                    {resolveCoverAuthorDisplay(meta.author, pick('Autor(a)', 'Author'))}
                                  </div>
                                )
                              );
                            })()}
                            {projectConfig.academicMeta.course && (
                              <div className="text-sm text-slate-700">{projectConfig.academicMeta.course}</div>
                            )}
                            {projectConfig.academicMeta.advisor && (
                              <div className="text-sm text-slate-700">
                                {pick('Orientação:', 'Advisor:')} {projectConfig.academicMeta.advisor}
                              </div>
                            )}
                          </div>

                          <div className="space-y-2">
                            <div className="text-center text-sm">
                              {[
                                projectConfig.academicMeta.city,
                                projectConfig.academicMeta.country,
                                projectConfig.academicMeta.year,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                            {sheetMeta &&
                              outerPos !== 'top-right' &&
                              outerPos !== 'top-left' &&
                              sheetMeta.pageNumberLabel && (
                                <div
                                  className={`text-[10pt] text-slate-500 ${
                                    outerPos === 'bottom-center'
                                      ? 'text-center'
                                      : outerPos === 'bottom-left'
                                      ? 'text-left'
                                      : 'text-right'
                                  }`}
                                >
                                  {sheetMeta.pageNumberLabel}
                                </div>
                              )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Automatic Blank Verso after Cover (Duplex Printing) */}
                    {hasCoverVerso && (() => {
                      const margins = getSheetMarginsPx(paperDims, 'even', doubleSided);
                      return (
                        <div
                          ref={(el) => {
                            sheetRefs.current[1] = el;
                          }}
                          data-paged-sheet="cover-verso"
                          data-page-side="even"
                          data-paged-sheet-blank="true"
                          className={`mx-auto border shadow-md flex items-center justify-center ${pagedPaperClass}`}
                          style={{
                            width: `${paperDims.paperWidthPx}px`,
                            minHeight: `${paperDims.paperHeightPx}px`,
                            padding: `${paperDims.marginTopPx}px ${margins.right}px ${paperDims.marginBottomPx}px ${margins.left}px`,
                          }}
                        >
                          <span className="paged-blank-verso-notice">
                            {pick(
                              'Verso em branco — impressão frente e verso',
                              'Blank verso — double-sided printing'
                            )}
                          </span>
                        </div>
                      );
                    })()}

                    {/* Paginated Pre-textual Sheets (Abstract, TOC with Page Numbers, Lists) */}
                    {hasPreTextualSheet &&
                      preTextualPages.map((prePage, prePageIdx) => {
                        const preSheetIdx = (hasCoverSheet ? 1 : 0) + (hasCoverVerso ? 1 : 0) + prePageIdx;
                        const sheetMeta = sheetNumberings[preSheetIdx];
                        const side = sheetMeta?.side || ((preSheetIdx + 1) % 2 === 1 ? 'odd' : 'even');
                        const margins = getSheetMarginsPx(paperDims, side, doubleSided);
                        const outerPos = sheetMeta?.outerNumberPosition || sheetMeta?.numberPosition || 'top-right';
                        return (
                          <div
                            key={`pre-textual-${prePageIdx}`}
                            ref={(el) => {
                              sheetRefs.current[preSheetIdx] = el;
                            }}
                            onClick={handlePreTextualNavClick}
                            data-paged-sheet={`pre-textual-${prePageIdx + 1}`}
                            data-page-side={side}
                            className={`mx-auto border shadow-md flex flex-col justify-between ${pagedPaperClass}`}
                            style={{
                              width: `${paperDims.paperWidthPx}px`,
                              minHeight: `${paperDims.paperHeightPx}px`,
                              padding: `${paperDims.marginTopPx}px ${margins.right}px ${paperDims.marginBottomPx}px ${margins.left}px`,
                              fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                              fontSize: `${activeProfile.typography.fontSizePt}pt`,
                              lineHeight: activeProfile.typography.lineSpacing,
                            }}
                          >
                            <div className="space-y-4">
                              <div className="flex items-center justify-between text-[10pt] text-slate-500 min-h-[18px]">
                                <span>
                                  {outerPos === 'top-left'
                                    ? sheetMeta?.pageNumberLabel || ''
                                    : sheetMeta?.runningHeadLabel || runningHeadLabel}
                                </span>
                                <span>
                                  {outerPos === 'top-left'
                                    ? sheetMeta?.runningHeadLabel || runningHeadLabel
                                    : outerPos === 'top-right'
                                    ? sheetMeta?.pageNumberLabel || ''
                                    : ''}
                                </span>
                              </div>
                              {prePage.blocks.map((blk) => (
                                <div
                                  key={blk.id}
                                  dangerouslySetInnerHTML={{ __html: blk.html }}
                                />
                              ))}
                            </div>

                            {sheetMeta &&
                              outerPos !== 'top-right' &&
                              outerPos !== 'top-left' &&
                              sheetMeta.pageNumberLabel && (
                                <div
                                  className={`text-[10pt] text-slate-500 pt-2 ${
                                    outerPos === 'bottom-center'
                                      ? 'text-center'
                                      : outerPos === 'bottom-left'
                                      ? 'text-left'
                                      : 'text-right'
                                  }`}
                                >
                                  {sheetMeta.pageNumberLabel}
                                </div>
                              )}
                          </div>
                        );
                      })}

                    {/* Paginated Body & References Sheets */}
                    {bodyPages.map((page) => {
                      const sheetIdx =
                        (hasCoverSheet ? 1 : 0) +
                        (hasCoverVerso ? 1 : 0) +
                        preTextualPages.length +
                        page.bodyPageIndex;
                      const sheetMeta = sheetNumberings[sheetIdx];
                      const side = sheetMeta?.side || ((sheetIdx + 1) % 2 === 1 ? 'odd' : 'even');
                      const margins = getSheetMarginsPx(paperDims, side, doubleSided);
                      const outerPos = sheetMeta?.outerNumberPosition || sheetMeta?.numberPosition || 'top-right';
                      if (page.isBlankVerso) {
                        return (
                          <div
                            key={`body-verso-${page.bodyPageIndex}`}
                            ref={(el) => {
                              sheetRefs.current[sheetIdx] = el;
                            }}
                            data-paged-sheet={`body-verso-${page.bodyPageIndex + 1}`}
                            data-page-side={side}
                            data-paged-sheet-blank="true"
                            className={`mx-auto border shadow-md flex items-center justify-center ${pagedPaperClass}`}
                            style={{
                              width: `${paperDims.paperWidthPx}px`,
                              minHeight: `${paperDims.paperHeightPx}px`,
                              padding: `${paperDims.marginTopPx}px ${margins.right}px ${paperDims.marginBottomPx}px ${margins.left}px`,
                            }}
                          >
                            <span className="paged-blank-verso-notice">
                              {pick(
                                'Verso em branco — impressão frente e verso',
                                'Blank verso — double-sided printing'
                              )}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={`body-page-${page.bodyPageIndex}`}
                          ref={(el) => {
                            sheetRefs.current[sheetIdx] = el;
                          }}
                          data-paged-sheet={`body-${page.bodyPageIndex + 1}`}
                          data-page-side={side}
                          className={`mx-auto border shadow-md flex flex-col justify-between paged-body-preview ${pagedPaperClass}`}
                          style={{
                            width: `${paperDims.paperWidthPx}px`,
                            minHeight: `${paperDims.paperHeightPx}px`,
                            padding: `${paperDims.marginTopPx}px ${margins.right}px ${paperDims.marginBottomPx}px ${margins.left}px`,
                            fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                            fontSize: `${activeProfile.typography.fontSizePt}pt`,
                            lineHeight: activeProfile.typography.lineSpacing,
                          }}
                        >
                          <div className="flex-1 flex flex-col">
                            <div className="flex items-center justify-between text-[10pt] text-slate-500 mb-3 border-b border-slate-100 pb-1 min-h-[20px]">
                              <span>
                                {outerPos === 'top-left'
                                  ? sheetMeta?.pageNumberLabel || ''
                                  : sheetMeta?.runningHeadLabel || ''}
                              </span>
                              <span>
                                {outerPos === 'top-left'
                                  ? sheetMeta?.runningHeadLabel || ''
                                  : outerPos === 'top-right'
                                  ? sheetMeta?.pageNumberLabel || ''
                                  : ''}
                              </span>
                            </div>
                            <div
                              lang={uiLocale === 'en' ? 'en' : 'pt'}
                              className={`prose-paged flex-1 flex flex-col ${
                                isAcademicMode && activeProfile.typography.firstParaNoIndentAfterHeading
                                  ? 'acad-first-no-indent'
                                  : ''
                              } ${
                                isAcademicMode && activeProfile.typography.dropCapFirstParagraph
                                  ? 'acad-dropcap'
                                  : ''
                              }`}
                              style={academicCssVars}
                            >
                              {page.blocks.map((blk) => (
                                <div
                                  key={blk.id}
                                  data-block-tag={blk.tagName}
                                  data-active-paged-block={
                                    view === 'split' &&
                                    followCursor &&
                                    blk.sourceBlockIndex === activeBlockIndex
                                      ? 'true'
                                      : undefined
                                  }
                                  className="flow-root"
                                  dangerouslySetInnerHTML={{ __html: blk.html }}
                                />
                              ))}

                              {page.footnotes.length > 0 && (
                                <div
                                  className="prose-paged-footnotes"
                                  data-paged-footnotes="true"
                                  aria-label={pick('Notas de rodapé da página', 'Page footnotes')}
                                >
                                  <div className="prose-paged-footnotes-rule" aria-hidden="true" />
                                  <ol className="space-y-1 list-none p-0 m-0">
                                    {page.footnotes.map((fn, idx) => (
                                      <li key={`${fn.index}-${idx}`}>
                                        <sup className="font-semibold mr-1">[{fn.index}]</sup>
                                        <span>{fn.note}</span>
                                      </li>
                                    ))}
                                  </ol>
                                </div>
                              )}
                            </div>
                          </div>

                          {sheetMeta &&
                            outerPos !== 'top-right' &&
                            outerPos !== 'top-left' &&
                            sheetMeta.pageNumberLabel && (
                              <div
                                className={`text-[10pt] text-slate-500 pt-2 ${
                                  outerPos === 'bottom-center'
                                    ? 'text-center'
                                    : outerPos === 'bottom-left'
                                    ? 'text-left'
                                    : 'text-right'
                                }`}
                              >
                                {sheetMeta.pageNumberLabel}
                              </div>
                            )}
                        </div>
                      );
                    })}

                    {/* Paginated Post-Textual Sheets (Glossário, Apêndices, Anexos, Índice) */}
                    {postTextualPages.map((page, pIdx) => {
                      const bodyNums = sheetNumberings.filter(
                        (s) => s.kind === 'body' && !s.isBlankVerso
                      );
                      const lastBodyNum = Number(bodyNums[bodyNums.length - 1]?.pageNumberLabel || bodyPages.length);
                      const postNumLabel = Number.isFinite(lastBodyNum)
                        ? String(lastBodyNum + pIdx + 1)
                        : '';
                      const numPos = activeProfile.pagination.numberPosition;
                      const sheetIdx =
                        (hasCoverSheet ? 1 : 0) +
                        (hasCoverVerso ? 1 : 0) +
                        preTextualPages.length +
                        bodyPages.length +
                        pIdx;
                      const side: 'odd' | 'even' = (sheetIdx + 1) % 2 === 1 ? 'odd' : 'even';
                      const margins = getSheetMarginsPx(paperDims, side, doubleSided);
                      const outerPos =
                        doubleSided && side === 'even'
                          ? numPos === 'top-right'
                            ? 'top-left'
                            : numPos === 'bottom-right'
                            ? 'bottom-left'
                            : 'bottom-center'
                          : numPos;
                      if (page.isBlankVerso) {
                        return (
                          <div
                            key={`post-verso-${pIdx}`}
                            ref={(el) => {
                              sheetRefs.current[sheetIdx] = el;
                            }}
                            data-paged-sheet={`post-verso-${pIdx + 1}`}
                            data-page-side={side}
                            data-paged-sheet-blank="true"
                            className={`mx-auto border shadow-md flex items-center justify-center ${pagedPaperClass}`}
                            style={{
                              width: `${paperDims.paperWidthPx}px`,
                              minHeight: `${paperDims.paperHeightPx}px`,
                              padding: `${paperDims.marginTopPx}px ${margins.right}px ${paperDims.marginBottomPx}px ${margins.left}px`,
                            }}
                          >
                            <span className="paged-blank-verso-notice">
                              {pick(
                                'Verso em branco — impressão frente e verso',
                                'Blank verso — double-sided printing'
                              )}
                            </span>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={`post-page-${pIdx}`}
                          ref={(el) => {
                            sheetRefs.current[sheetIdx] = el;
                          }}
                          data-paged-sheet={`post-${pIdx + 1}`}
                          data-page-side={side}
                          className={`mx-auto border shadow-md flex flex-col justify-between paged-body-preview ${pagedPaperClass}`}
                          style={{
                            width: `${paperDims.paperWidthPx}px`,
                            minHeight: `${paperDims.paperHeightPx}px`,
                            padding: `${paperDims.marginTopPx}px ${margins.right}px ${paperDims.marginBottomPx}px ${margins.left}px`,
                            fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                            fontSize: `${activeProfile.typography.fontSizePt}pt`,
                            lineHeight: activeProfile.typography.lineSpacing,
                          }}
                        >
                          <div className="flex-1 flex flex-col">
                            <div className="flex items-center justify-between text-[10pt] text-slate-500 mb-3 border-b border-slate-100 pb-1 min-h-[20px]">
                              <span>{outerPos === 'top-left' ? postNumLabel : ''}</span>
                              <span>{outerPos === 'top-right' ? postNumLabel : ''}</span>
                            </div>
                            <div
                              lang={uiLocale === 'en' ? 'en' : 'pt'}
                              className="prose-paged flex-1 flex flex-col"
                              style={academicCssVars}
                            >
                              {page.blocks.map((blk) => (
                                <div
                                  key={blk.id}
                                  className="flow-root"
                                  dangerouslySetInnerHTML={{ __html: blk.html }}
                                />
                              ))}
                            </div>
                          </div>
                          {outerPos !== 'top-right' && outerPos !== 'top-left' && postNumLabel && (
                            <div
                              className={`text-[10pt] text-slate-500 pt-2 ${
                                outerPos === 'bottom-center'
                                  ? 'text-center'
                                  : outerPos === 'bottom-left'
                                  ? 'text-left'
                                  : 'text-right'
                              }`}
                            >
                              {postNumLabel}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
};
