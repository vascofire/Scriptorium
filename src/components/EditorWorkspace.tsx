import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, FileCode2, Replace, Search, X } from 'lucide-react';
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
import {
  extractCitedKeysFromHtml,
  formatBibliographyEntryHtml,
  sortBibliography,
} from '../utils/citations';
import {
  ProseMirrorEditor,
  type ProseMirrorController,
  type SelectionContextPayload,
} from './ProseMirrorEditor';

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
  meta: DocumentMeta;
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
  meta,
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
}) => {
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [replaceFeedback, setReplaceFeedback] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  const isAcademicMode = !!DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode)?.isAcademic;
  const academicCssVars = useMemo<React.CSSProperties>(() => {
    if (!isAcademicMode) return {};
    const t = activeProfile.typography;
    const h = activeProfile.headings;
    const bodyPt = t.fontSizePt;
    const h1Pt = t.h1SizePt ?? bodyPt + 2;
    const h2Pt = t.h2SizePt ?? bodyPt;
    const h3Pt = t.h3SizePt ?? bodyPt;
    const h4Pt = t.h4SizePt ?? bodyPt;
    const quotePt = t.longQuoteSizePt ?? Math.max(9, bodyPt - 2);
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
      '--acad-quote-indent-cm': `${t.longQuoteIndentCm ?? 4}cm`,
      '--acad-quote-line-height': String(t.longQuoteLineSpacing ?? 1.15),
      '--acad-body-letter-spacing': `${t.bodyLetterSpacingEm ?? 0}em`,
      '--acad-heading-letter-spacing': `${t.headingLetterSpacingEm ?? 0}em`,
      '--acad-hyphens': t.hyphensAuto === false ? 'manual' : 'auto',
      '--acad-text-wrap': t.textWrapPretty === false ? 'wrap' : 'pretty',
      '--acad-numeral-variant': numeralVariant,
      '--acad-measure-max': t.measureMaxCh && t.measureMaxCh > 0 ? `${t.measureMaxCh}ch` : 'none',
      '--acad-h1-weight': h.h1Bold ? '700' : '600',
      '--acad-h1-transform': h.h1Uppercase ? 'uppercase' : 'none',
      '--acad-h1-align': h.h1Centered ? 'center' : 'left',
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
      } ${activeProfile.typography.dropCapFirstParagraph ? 'acad-dropcap' : ''}`
    : '';

  const syncedPreviewHtml = useMemo(() => syncCrossReferenceLabels(docHtml), [docHtml]);
  const indices = useMemo(() => extractDocumentIndices(syncedPreviewHtml), [syncedPreviewHtml]);
  const sortedRefs = useMemo(() => {
    const cited = extractCitedKeysFromHtml(docHtml);
    const libMap = new Map(citations.map((c) => [c.citeKey, c]));
    const used = Array.from(new Set(cited))
      .map((k) => libMap.get(k))
      .filter((x): x is CslReference => !!x);
    const list = used.length > 0 ? used : citations;
    return sortBibliography(list, projectConfig.citationStyle, cited);
  }, [docHtml, citations, projectConfig.citationStyle]);

  const handleCount = (q: string) => {
    setFindQuery(q);
    setReplaceFeedback('');
    setMatchCount(q ? onCountMatches(q) : null);
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const count = onReplaceAll(findQuery, replaceText);
    setMatchCount(0);
    setReplaceFeedback(`${count} ocorrência(s) substituída(s)`);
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
  const pagedPaperMaxWidthClass = isLetterPaper ? 'max-w-[762px]' : 'max-w-[740px]';
  const pagedCoverMinHeightClass = isLetterPaper ? 'min-h-[903px]' : 'min-h-[960px]';
  const pagedPaperClass =
    theme === 'soft-gray'
      ? 'bg-[#E2E5E9] text-[#16181D] border-[#B8BDC5]'
      : theme === 'high-contrast'
      ? 'bg-white text-black border-2 border-black'
      : 'bg-white text-slate-900 border-slate-300';

  return (
    <main
      className="flex-1 min-w-0 flex flex-col overflow-hidden relative"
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
          className="flex flex-wrap items-center gap-2 px-4 py-2 border-b text-xs shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
            <label htmlFor="srFindInput" className="sr-only">
              Procurar texto
            </label>
            <input
              id="srFindInput"
              type="text"
              value={findQuery}
              onChange={(e) => handleCount(e.target.value)}
              placeholder="Procurar no texto…"
              autoFocus
              className="px-2 py-1 rounded border text-xs w-44"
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
              Substituir por
            </label>
            <input
              id="srReplaceInput"
              type="text"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="Substituir por…"
              className="px-2 py-1 rounded border text-xs w-44"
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
            className="px-2.5 py-1 rounded font-medium border text-xs cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent-ink)',
              borderColor: 'var(--accent-ink)',
              color: '#FFFFFF',
            }}
          >
            Substituir tudo
          </button>

          {matchCount !== null && (
            <span className="font-code text-[11px] text-[var(--text-muted)]">
              {matchCount} ocorrência(s)
            </span>
          )}
          {replaceFeedback && (
            <span className="font-code text-[11px] text-[var(--ok-ink)]">{replaceFeedback}</span>
          )}

          <button
            type="button"
            onClick={onCloseSr}
            aria-label="Fechar barra de procura"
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
              Largue o ficheiro Markdown (.md) para importar
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              O front matter YAML e o corpo serão carregados no editor.
            </p>
          </div>
        </div>
      )}

      {/* Split / Editor / Preview Container */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* WYSIWYG A4 ProseMirror Area */}
        <div
          className={`flex-1 min-w-0 overflow-y-auto ${
            view === 'split' ? 'px-3 sm:px-5 py-4 h-1/2 md:h-auto' : 'px-4 sm:px-8 py-6'
          } ${view === 'preview' ? 'hidden' : 'block'}`}
        >
          {/* Quiet unboxed metadata & profile strip above paper */}
          <div className="max-w-[794px] mx-auto mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-subtle)]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span>{meta.category || 'Geral'}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeProfile.shortName} ({activeProfile.page.size})
              </span>
              {isAcademicMode && activeAcademicStyle && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[220px]" title={activeAcademicStyle.description}>
                    {activeAcademicStyle.name}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{projectConfig.orthography === 'ao90' ? 'pt-PT · AO90' : 'pt-PT · Pré-AO90'}</span>
              {meta.tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[200px]">{meta.tags.join(', ')}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-3">
              {isAcademicMode && onOpenAcademicStyleModal && (
                <button
                  type="button"
                  onClick={onOpenAcademicStyleModal}
                  className="text-xs font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Estilos & Fontes
                </button>
              )}
              <button
                type="button"
                onClick={onOpenProfileModal}
                className="text-xs font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
              >
                Capa & Perfil
              </button>
              <button
                type="button"
                onClick={onOpenMetadata}
                className="text-xs font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
              >
                Editar metadados
              </button>
            </div>
          </div>

          <div
            lang="pt"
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
            <ProseMirrorEditor
              ref={pmRef}
              initialHtml={initialHtml}
              focusMode={focusMode}
              spellcheckEnabled={editorSettings.spellcheckEnabled}
              inlineIssueHighlights={editorSettings.inlineIssueHighlights}
              issues={issues}
              citations={citations}
              citationStyle={projectConfig.citationStyle}
              onDocChange={onDocChange}
              onSelectionContext={onSelectionContext}
              onContextMenu={onEditorContextMenu}
              onEditEquation={onEditEquation}
              onEditChart={onEditChart}
              className={`editor-page ${acadExtraClasses} ${
                numberedSections ? 'numbered' : ''
              } ${focusMode ? 'focus-mode' : ''} ${view === 'split' ? 'split-view' : ''}`}
            />
          </div>
        </div>

        {/* Preview Area: Paged Academic View OR Markdown GFM */}
        {(view === 'preview' || view === 'split') && (
          <section
            aria-label="Pré-visualização do Documento"
            className={`flex flex-col overflow-hidden ${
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
              className="flex items-center justify-between px-4 py-2 border-b text-xs shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onPreviewKindChange('paged')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      previewKind === 'paged' ? 'var(--accent-ink)' : 'transparent',
                    borderColor:
                      previewKind === 'paged' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: previewKind === 'paged' ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  <BookOpen className="w-3.5 h-3.5" /> Vista Paginada
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewKindChange('markdown')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      previewKind === 'markdown' ? 'var(--accent-ink)' : 'transparent',
                    borderColor:
                      previewKind === 'markdown' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: previewKind === 'markdown' ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  <FileCode2 className="w-3.5 h-3.5" /> Markdown & YAML
                </button>
              </div>

              {previewKind === 'paged' ? (
                <span className="text-[11px] font-code text-[var(--text-muted)]">
                  {isLetterPaper
                    ? 'US Letter (21,59 × 27,94 cm)'
                    : 'A4 (21,0 × 29,7 cm)'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs cursor-pointer hover:bg-[var(--bg-elevated)]"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {copiedMd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--ok-ink)]" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Markdown</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {previewKind === 'markdown' ? (
              <pre
                className="flex-1 overflow-auto p-5 font-code text-[12.5px] leading-relaxed whitespace-pre-wrap"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-ink)' }}
              >
                {markdownOutput}
              </pre>
            ) : (
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6" style={{ zoom: zoomRatio }}>
                  {/* Page 1: Cover Sheet (when enabled) */}
                  {activeProfile.cover.enabled && (
                    <div
                      className={`${pagedPaperMaxWidthClass} mx-auto border shadow-md flex flex-col justify-between ${pagedCoverMinHeightClass} ${pagedPaperClass}`}
                    style={{
                      padding: `min(${activeProfile.page.marginTopCm}cm, 10%) min(${activeProfile.page.marginRightCm}cm, 13%) min(${activeProfile.page.marginBottomCm}cm, 10%) min(${activeProfile.page.marginLeftCm}cm, 13%)`,
                      fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                      fontSize: `${activeProfile.typography.fontSizePt}pt`,
                      lineHeight: activeProfile.typography.lineSpacing,
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10pt] text-slate-500 mb-4">
                        <span>
                          {activeProfile.pagination.runningHeadMode === 'apa6-prefix' && runningHeadLabel
                            ? `Running head: ${runningHeadLabel}`
                            : activeProfile.pagination.runningHeadMode === 'apa7-professional'
                            ? runningHeadLabel
                            : ''}
                        </span>
                        <span>{activeProfile.pagination.coverNumbered ? '1' : ''}</span>
                      </div>

                      {(activeProfile.cover.countryInsigniaDataUrl ||
                        activeProfile.cover.institutionInsigniaDataUrl) && (
                        <div
                          className={`mb-5 ${
                            activeProfile.cover.insigniaLayout === 'split-top'
                              ? 'flex items-center justify-between'
                              : activeProfile.cover.insigniaLayout === 'left-header'
                              ? 'flex items-center gap-4 text-left'
                              : 'flex flex-col items-center gap-3'
                          }`}
                        >
                          {activeProfile.cover.countryInsigniaDataUrl && (
                            <img
                              src={activeProfile.cover.countryInsigniaDataUrl}
                              alt="Insígnia Nacional"
                              style={{ height: `${activeProfile.cover.insigniaHeightCm}cm` }}
                              className="w-auto object-contain"
                            />
                          )}
                          {activeProfile.cover.institutionInsigniaDataUrl && (
                            <img
                              src={activeProfile.cover.institutionInsigniaDataUrl}
                              alt="Insígnia Institucional"
                              style={{ height: `${activeProfile.cover.insigniaHeightCm}cm` }}
                              className="w-auto object-contain"
                            />
                          )}
                          {activeProfile.cover.insigniaLayout === 'left-header' && (
                            <div className="font-bold uppercase text-sm">
                              {projectConfig.academicMeta.institution}
                            </div>
                          )}
                        </div>
                      )}

                      {activeProfile.cover.insigniaLayout !== 'left-header' && (
                        <div className="text-center font-bold uppercase tracking-wide">
                          {projectConfig.academicMeta.institution}
                          {projectConfig.academicMeta.faculty && (
                            <div className="font-normal normal-case text-sm mt-1">
                              {projectConfig.academicMeta.faculty}
                            </div>
                          )}
                        </div>
                      )}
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
                        {meta.title || 'Sem título'}
                      </h1>
                      {meta.subtitle && <p className="text-sm text-slate-600">{meta.subtitle}</p>}
                      <div className="pt-4 font-medium">{meta.author || 'Autor(a)'}</div>
                      {projectConfig.academicMeta.course && (
                        <div className="text-sm text-slate-700">{projectConfig.academicMeta.course}</div>
                      )}
                      {projectConfig.academicMeta.advisor && (
                        <div className="text-sm text-slate-700">
                          Orientação: {projectConfig.academicMeta.advisor}
                        </div>
                      )}
                    </div>

                    <div className="text-center text-sm">
                      {[
                        projectConfig.academicMeta.city,
                        projectConfig.academicMeta.country,
                        projectConfig.academicMeta.year,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                )}

                {/* Page 2: Pre-textual (Abstract & Auto Indices) */}
                {(activeProfile.cover.includeAbstract ||
                  activeProfile.cover.includeToc ||
                  (activeProfile.cover.includeListOfFigures && indices.figures.length > 0) ||
                  (activeProfile.cover.includeListOfTables && indices.tables.length > 0)) && (
                  <div
                    className={`${pagedPaperMaxWidthClass} mx-auto border shadow-md space-y-5 ${pagedPaperClass}`}
                    style={{
                      padding: `min(${activeProfile.page.marginTopCm}cm, 10%) min(${activeProfile.page.marginRightCm}cm, 13%) min(${activeProfile.page.marginBottomCm}cm, 10%) min(${activeProfile.page.marginLeftCm}cm, 13%)`,
                      fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                      fontSize: `${activeProfile.typography.fontSizePt}pt`,
                      lineHeight: activeProfile.typography.lineSpacing,
                    }}
                  >
                    <div className="flex items-center justify-between text-[10pt] text-slate-500">
                      <span>{runningHeadLabel}</span>
                      <span>
                        {activeProfile.pagination.preTextualNumbering === 'roman-lower'
                          ? 'ii'
                          : activeProfile.pagination.preTextualNumbering === 'arabic-continuous'
                          ? '2'
                          : ''}
                      </span>
                    </div>
                    {activeProfile.cover.includeAbstract && projectConfig.academicMeta.abstractPt && (
                      <div>
                        <h2 className="font-bold text-center mb-2">Resumo</h2>
                        <p className="text-justify">{projectConfig.academicMeta.abstractPt}</p>
                        {projectConfig.academicMeta.keywords.length > 0 && (
                          <p className="mt-2">
                            <strong>Palavras-chave:</strong>{' '}
                            {projectConfig.academicMeta.keywords.join('; ')}.
                          </p>
                        )}
                      </div>
                    )}
                    {activeProfile.cover.includeToc && indices.toc.length > 0 && (
                      <div>
                        <h2 className="font-bold text-center mb-2">Sumário Automático</h2>
                        <ul className="space-y-1 text-sm">
                          {indices.toc.map((t, i) => (
                            <li key={i} style={{ paddingLeft: `${(t.level - 1) * 16}px` }}>
                              <span className="font-semibold mr-2">{t.numberLabel}</span>
                              <span>{t.title}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {indices.figures.length > 0 && (
                      <div>
                        <h3 className="font-bold text-sm mb-1">Lista de Figuras</h3>
                        <ul className="text-xs space-y-0.5">
                          {indices.figures.map((f) => (
                            <li key={f.index}>
                              Figura {f.index} — {f.caption}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {indices.tables.length > 0 && (
                      <div>
                        <h3 className="font-bold text-sm mb-1">Lista de Tabelas</h3>
                        <ul className="text-xs space-y-0.5">
                          {indices.tables.map((t) => (
                            <li key={t.index}>
                              Tabela {t.index} — {t.caption}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Body Page Preview + Formatted References */}
                <div
                  className={`${pagedPaperMaxWidthClass} mx-auto border shadow-md paged-body-preview ${pagedPaperClass}`}
                  style={{
                    padding: `min(${activeProfile.page.marginTopCm}cm, 10%) min(${activeProfile.page.marginRightCm}cm, 13%) min(${activeProfile.page.marginBottomCm}cm, 10%) min(${activeProfile.page.marginLeftCm}cm, 13%)`,
                    fontFamily: resolveAcademicFontCss(activeProfile.typography.fontFamily),
                    fontSize: `${activeProfile.typography.fontSizePt}pt`,
                    lineHeight: activeProfile.typography.lineSpacing,
                  }}
                >
                  <div className="flex items-center justify-between text-[10pt] text-slate-500 mb-4 border-b border-slate-100 pb-1">
                    <span>{runningHeadLabel}</span>
                    <span>
                      {activeProfile.pagination.bodyStartNumberAtOne ? '1' : '3'}
                    </span>
                  </div>
                  <div
                    lang="pt"
                    className={`prose-paged ${
                      isAcademicMode && activeProfile.typography.firstParaNoIndentAfterHeading
                        ? 'acad-first-no-indent'
                        : ''
                    } ${
                      isAcademicMode && activeProfile.typography.dropCapFirstParagraph
                        ? 'acad-dropcap'
                        : ''
                    } ${numberedSections ? 'numbered' : ''}`}
                    style={academicCssVars}
                    dangerouslySetInnerHTML={{ __html: syncedPreviewHtml }}
                  />
                  {sortedRefs.length > 0 && (
                    <div className="mt-8 pt-4 border-t border-slate-300">
                      <h2 className="font-bold mb-3">Referências</h2>
                      <div className="space-y-2">
                        {sortedRefs.map((ref, idx) => (
                          <p
                            key={ref.id}
                            style={{ paddingLeft: '1.27cm', textIndent: '-1.27cm' }}
                            dangerouslySetInnerHTML={{
                              __html: formatBibliographyEntryHtml(
                                ref,
                                projectConfig.citationStyle,
                                idx + 1
                              ),
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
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
