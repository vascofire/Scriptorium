import React, { useState } from 'react';
import JSZip from 'jszip';
import { CheckCircle2, FileArchive, FileCode2, FileDown, FileText, Printer, X } from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import type { InstitutionProfile, ProjectConfig, ProjectWorkspace } from '../types/editor';
import {
  downloadDocxBytes,
  exportDocxHybrid,
  type DocxEngineMode,
} from '../utils/docxExport';
import { generateLatexDocument } from '../utils/latexExport';
import { compileWorkspaceSections } from '../utils/projectStorage';
import { extractDocumentIndices } from '../utils/academicEngine';
import {
  buildPagedBlocks,
  buildPreTextualBlocks,
  buildSheetNumbering,
  computeDocumentPageMaps,
  DEFAULT_PAGED_LABELS_PT,
  getPaperDimensionsPx,
  paginateBlocksToPages,
} from '../utils/pagedPreview';

interface ExportModalProps {
  open: boolean;
  title: string;
  author: string;
  docHtml: string;
  markdownDocument: string;
  profile: InstitutionProfile;
  config: ProjectConfig;
  numberedSections?: boolean;
  citations: import('../types/editor').CslReference[];
  activeWorkspace?: ProjectWorkspace | null;
  onChangePrimarySectionNewPage?: (enabled: boolean) => void;
  onChangeDoubleSided?: (enabled: boolean) => void;
  onExportProjectZip?: () => Promise<void> | void;
  onPrint?: () => void;
  onClose: () => void;
  onExportSuccess: (msg: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  title,
  author,
  docHtml,
  markdownDocument,
  profile,
  config,
  numberedSections,
  citations,
  activeWorkspace = null,
  onChangePrimarySectionNewPage,
  onChangeDoubleSided,
  onExportProjectZip,
  onPrint,
  onClose,
  onExportSuccess,
}) => {
  const { pick } = useUiLocale();
  const [engine, setEngine] = useState<DocxEngineMode>('auto');
  const [compileAllSections, setCompileAllSections] = useState(true);
  const isArticleThesis = Boolean(
    activeWorkspace &&
      (activeWorkspace.projectConfig.mode === 'tese-artigos' ||
        activeWorkspace.sections.some((s) => s.sectionRole === 'article'))
  );
  const [insertPageBreaks, setInsertPageBreaks] = useState(isArticleThesis);
  const [includeArticleNotices, setIncludeArticleNotices] = useState(true);
  const [primarySectionNewPage, setPrimarySectionNewPage] = useState(
    profile.headings.primarySectionNewPage
  );
  const [doubleSided, setDoubleSided] = useState(
    Boolean(profile.pagination.doubleSided)
  );
  const [exporting, setExporting] = useState(false);

  React.useEffect(() => {
    if (!open) return;
    setInsertPageBreaks(isArticleThesis);
    setIncludeArticleNotices(true);
    setPrimarySectionNewPage(profile.headings.primarySectionNewPage);
    setDoubleSided(Boolean(profile.pagination.doubleSided));
  }, [
    open,
    isArticleThesis,
    profile.headings.primarySectionNewPage,
    profile.pagination.doubleSided,
  ]);

  if (!open) return null;

  const activeSection = activeWorkspace
    ? activeWorkspace.sections.find((s) => s.id === activeWorkspace.activeSectionId) ||
      activeWorkspace.sections[0] ||
      null
    : null;
  const activeIsStandaloneArticle = Boolean(
    activeWorkspace && !compileAllSections && activeSection?.sectionRole === 'article'
  );

  const resolveCompiledInputs = () => {
    if (!activeWorkspace) {
      return {
        effectiveTitle: title,
        effectiveHtml: docHtml,
        effectiveMd: markdownDocument,
        effectiveModeId: config.mode,
      };
    }
    if (compileAllSections) {
      const compiled = compileWorkspaceSections({
        workspace: activeWorkspace,
        insertPageBreaks,
        includeArticleNotices: isArticleThesis ? includeArticleNotices : false,
      });
      return {
        effectiveTitle: activeWorkspace.name,
        effectiveHtml: compiled.html,
        effectiveMd: compiled.markdown,
        effectiveModeId: activeWorkspace.projectConfig.mode,
      };
    }
    const singleCompiled = activeSection
      ? compileWorkspaceSections({
          workspace: activeWorkspace,
          includeSectionIds: [activeSection.id],
          insertPageBreaks: false,
          includeArticleNotices: false,
        })
      : null;
    return {
      effectiveTitle: activeSection?.title || title,
      effectiveHtml: docHtml || singleCompiled?.html || '',
      effectiveMd: markdownDocument || singleCompiled?.markdown || '',
      effectiveModeId: activeIsStandaloneArticle
        ? ('artigo-cientifico' as const)
        : activeWorkspace.projectConfig.mode,
    };
  };

  const effectiveNumberedSections =
    numberedSections ?? profile.headings.numberedSections;
  const effectiveProfile: InstitutionProfile =
    effectiveNumberedSections === profile.headings.numberedSections &&
    primarySectionNewPage === profile.headings.primarySectionNewPage &&
    doubleSided === Boolean(profile.pagination.doubleSided)
      ? profile
      : {
          ...profile,
          headings: {
            ...profile.headings,
            primarySectionNewPage,
            numberedSections: effectiveNumberedSections,
          },
          pagination: {
            ...profile.pagination,
            doubleSided,
          },
        };

  const handleExportLatex = async () => {
    setExporting(true);
    try {
      const { effectiveTitle, effectiveHtml } = resolveCompiledInputs();
      const { tex, bibtex, filename } = generateLatexDocument({
        title: effectiveTitle,
        author,
        docHtml: effectiveHtml,
        profile: effectiveProfile,
        meta: config.academicMeta,
        citationStyle: config.citationStyle,
        citations,
      });
      const zip = new JSZip();
      zip.file(filename, tex);
      zip.file('referencias.bib', bibtex);
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename.replace(/\.tex$/i, '-latex.zip');
      a.click();
      URL.revokeObjectURL(url);
      onExportSuccess(
        pick(
          `Pacote LaTeX gerado (${filename} + referencias.bib)`,
          `LaTeX bundle generated (${filename} + referencias.bib)`
        )
      );
      onClose();
    } finally {
      setExporting(false);
    }
  };

  const handleExportDocx = async () => {
    setExporting(true);
    try {
      const { effectiveTitle, effectiveHtml, effectiveMd, effectiveModeId } =
        resolveCompiledInputs();

      let tocPageMap: Record<number, string> | undefined;
      try {
        const paperDims = getPaperDimensionsPx(effectiveProfile);
        const bodyBlocks = buildPagedBlocks({
          bodyHtml: effectiveHtml,
          referencesHeading: DEFAULT_PAGED_LABELS_PT.references,
          contentWidthPx: paperDims.contentWidthPx,
          profile: effectiveProfile,
          shouldAutoNumberSections: effectiveNumberedSections,
        });
        const bodyPages = paginateBlocksToPages(bodyBlocks, paperDims.contentHeightPx, undefined, {
          widowOrphanControl: effectiveProfile.pagination.widowOrphanControl,
          allowIntraBlockSplit: true,
        });
        const indices = extractDocumentIndices(effectiveHtml);
        const draftPre = buildPreTextualBlocks({
          profile: effectiveProfile,
          academicMeta: config.academicMeta,
          indices,
          pageMaps: { tocPageMap: {}, figurePageMap: {}, tablePageMap: {}, sourceBlockToBodyPageIdx: {} },
          labels: DEFAULT_PAGED_LABELS_PT,
          contentWidthPx: paperDims.contentWidthPx,
          docTitle: effectiveTitle,
          docAuthor: author,
          includeFormalFrontMatter: Boolean(effectiveProfile.cover.enabled),
        });
        const draftPrePages = paginateBlocksToPages(draftPre, paperDims.contentHeightPx, undefined, {
          widowOrphanControl: true,
          allowIntraBlockSplit: true,
          lineHeightPx: 22,
        });
        const sheetNums = buildSheetNumbering({
          hasCover: Boolean(effectiveProfile.cover.enabled),
          hasPreTextual: draftPrePages.length > 0,
          preTextualPageCount: draftPrePages.length,
          bodyPageCount: bodyPages.length,
          profile: effectiveProfile,
          shortTitle: config.academicMeta.runningHeadShort || '',
          docTitle: effectiveTitle,
          doubleSided,
        });
        const maps = computeDocumentPageMaps({
          bodyPages,
          bodySheetNumberings: sheetNums.filter((s) => s.kind === 'body'),
        });
        if (Object.keys(maps.tocPageMap).length > 0) {
          tocPageMap = maps.tocPageMap;
        }
      } catch {
        tocPageMap = undefined;
      }

      const res = await exportDocxHybrid({
        title: effectiveTitle,
        author,
        docHtml: effectiveHtml,
        markdownDocument: effectiveMd,
        profile: effectiveProfile,
        meta: config.academicMeta,
        modeId: effectiveModeId,
        citationStyle: config.citationStyle,
        citations,
        engine,
        tocPageMap,
      });
      downloadDocxBytes(res.bytes, res.filename);
      onExportSuccess(
        pick(
          `DOCX gerado (${res.note || res.engineUsed}): ${res.filename}`,
          `DOCX generated (${res.note || res.engineUsed}): ${res.filename}`
        )
      );
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick('Exportar Documento Formatado (DOCX)', 'Export Formatted Document (DOCX)')}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] rounded-xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b shrink-0"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2">
            <FileDown className="w-4 h-4 text-[var(--accent-ink)]" />
            <h2 className="font-editorial-display text-base font-semibold">
              {pick('Exportar Documento Word (.DOCX)', 'Export Word Document (.DOCX)')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar exportação', 'Close export')}
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm overflow-y-auto">
          {/* Active Profile Summary */}
          <div
            className="p-3.5 rounded-lg border space-y-1"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="font-semibold text-sm">{profile.name}</div>
            <div className="text-[var(--text-muted)]">
              {pick('Papel', 'Paper')} {profile.page.size} · {pick('Margens', 'Margins')} {profile.page.marginTopCm}/{profile.page.marginLeftCm}/{profile.page.marginBottomCm}/{profile.page.marginRightCm} cm · {profile.typography.fontFamily} {profile.typography.fontSizePt}pt · {pick('Entrelinha', 'Line spacing')} {profile.typography.lineSpacing}
            </div>
            <div className="text-[var(--text-muted)]">
              {pick('Paginação:', 'Pagination:')} {profile.pagination.numberPosition} · {pick('Pré-textuais:', 'Front matter:')} {profile.pagination.preTextualNumbering} · {pick('Capa', 'Cover')} {profile.cover.enabled ? pick('ativada (com insígnias configuradas)', 'enabled (with configured insignias)') : pick('desativada', 'disabled')}
            </div>
          </div>

          {/* Primary section page-break control */}
          <div
            className="p-3 rounded-lg border space-y-1.5"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <label className="flex items-center gap-2 font-medium cursor-pointer text-[var(--text-ink)]">
              <input
                type="checkbox"
                checked={primarySectionNewPage}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setPrimarySectionNewPage(checked);
                  onChangePrimarySectionNewPage?.(checked);
                }}
                className="accent-[var(--accent-ink)]"
              />
              <span>
                {pick(
                  'Iniciar secções principais em nova página (ex.: 1. Introdução, 2. Enquadramento, Conclusão…)',
                  'Start major sections on a new page (e.g., 1. Introduction, 2. Literature Review, Conclusion…)'
                )}
              </span>
            </label>
            <p className="text-[14px] text-[var(--text-muted)] pl-5 leading-relaxed">
              {profile.standardFamily.startsWith('apa')
                ? pick(
                    'A norma APA (7.ª/6.ª ed.) mantém as secções do corpo contínuas por padrão (quebrando apenas Capa, Resumo e Referências). Ative esta opção para iniciar cada capítulo ou secção principal em nova página no DOCX, LaTeX, Vista Paginada e Impressão/PDF.',
                    'APA (7th/6th ed.) keeps body sections continuous by default (breaking only Cover, Abstract, and References). Enable this option to start each chapter or major section on a new page across DOCX, LaTeX, Paged View, and Print/PDF.'
                  )
                : pick(
                    'Ativo por padrão na ABNT e NP ISO 690 para que cada capítulo ou secção principal comece em nova página (DOCX, LaTeX, Vista Paginada e Impressão/PDF). As Referências iniciam sempre em nova página.',
                    'Enabled by default in ABNT and NP ISO 690 so every chapter or major section begins on a new page (DOCX, LaTeX, Paged View, and Print/PDF). References always start on a new page.'
                  )}
            </p>
            <div className="pt-1.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <label className="flex items-center gap-2 font-medium cursor-pointer text-[var(--text-ink)]">
                <input
                  type="checkbox"
                  checked={doubleSided}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDoubleSided(checked);
                    onChangeDoubleSided?.(checked);
                  }}
                  className="accent-[var(--accent-ink)]"
                />
                <span>
                  {pick(
                    'Impressão frente e verso (margens espelhadas e página ímpar automática)',
                    'Double-sided printing (mirror margins & automatic odd-page starts)'
                  )}
                </span>
              </label>
              <p className="text-[14px] text-[var(--text-muted)] pl-5 leading-relaxed mt-0.5">
                {pick(
                  'Espelha as margens interna/externa nas páginas pares, alinha os números nos cantos externos e insere verso em branco automático para que os capítulos e secções principais comecem sempre em página ímpar (DOCX, LaTeX twoside/openright, Vista Paginada e Impressão/PDF).',
                  'Mirrors inner/outer margins on even pages, aligns page numbers to outer corners, and automatically inserts blank verso sheets so chapters and major sections always start on an odd page (DOCX, LaTeX twoside/openright, Paged View, and Print/PDF).'
                )}
              </p>
            </div>
          </div>

          {activeWorkspace && (
            <div
              className="p-3 rounded-lg border space-y-2"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--accent-ink)',
              }}
            >
              <div className="font-semibold text-sm text-[var(--accent-ink)]">
                {isArticleThesis
                  ? pick(
                      `Compilação de Tese por Artigos (${activeWorkspace.sections.length} capítulos)`,
                      `Article-Based Thesis Compilation (${activeWorkspace.sections.length} chapters)`
                    )
                  : pick(
                      `Âmbito do Projeto Multi-Ficheiro (${activeWorkspace.sections.length} secções)`,
                      `Multi-File Project Scope (${activeWorkspace.sections.length} sections)`
                    )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCompileAllSections(true)}
                  aria-pressed={compileAllSections}
                  className={`p-2 rounded border text-left cursor-pointer transition-colors ${
                    compileAllSections
                      ? 'border-[var(--accent-ink)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="font-semibold text-[14.5px] text-[var(--text-ink)]">
                    {isArticleThesis
                      ? pick('Tese Completa Compilada', 'Compiled Full Thesis')
                      : pick('Compilar projeto completo', 'Compile full project')}
                  </div>
                  <div className="text-[13.5px] text-[var(--text-muted)] mt-0.5">
                    {pick(
                      `Une todos os ${activeWorkspace.sections.length} capítulos por ordem.`,
                      `Merges all ${activeWorkspace.sections.length} ordered chapters.`
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCompileAllSections(false)}
                  aria-pressed={!compileAllSections}
                  className={`p-2 rounded border text-left cursor-pointer transition-colors ${
                    !compileAllSections
                      ? 'border-[var(--accent-ink)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="font-semibold text-[14.5px] text-[var(--text-ink)]">
                    {activeSection?.sectionRole === 'article'
                      ? pick('Artigo Isolado (IMRaD)', 'Standalone Article (IMRaD)')
                      : pick('Apenas secção ativa', 'Active section only')}
                  </div>
                  <div className="text-[13.5px] text-[var(--text-muted)] mt-0.5 truncate">
                    {activeSection?.title || title}
                  </div>
                </button>
              </div>

              {compileAllSections && (
                <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1.5 text-[14px]">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[var(--text-ink)]">
                    <input
                      type="checkbox"
                      checked={insertPageBreaks}
                      onChange={(e) => setInsertPageBreaks(e.target.checked)}
                      className="accent-[var(--accent-ink)]"
                    />
                    <span>
                      {pick(
                        'Quebra de página entre capítulos/artigos',
                        'Page break between chapters/articles'
                      )}
                    </span>
                  </label>
                  {isArticleThesis && (
                    <label className="flex items-center gap-1.5 cursor-pointer text-[var(--text-ink)]">
                      <input
                        type="checkbox"
                        checked={includeArticleNotices}
                        onChange={(e) => setIncludeArticleNotices(e.target.checked)}
                        className="accent-[var(--accent-ink)]"
                      />
                      <span>
                        {pick(
                          'Incluir nota editorial (periódico/DOI/coautoria)',
                          'Include editorial status note (journal/DOI/co-authors)'
                        )}
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Seletor de motor (100% offline, no navegador) */}
          <div className="space-y-2">
            <div className="font-semibold">
              {pick('Motor de geração DOCX (offline)', 'DOCX generation engine (offline)')}
            </div>

            <label
              className="flex items-start gap-2.5 p-2.5 rounded border cursor-pointer"
              style={{
                borderColor: engine === 'auto' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                backgroundColor: engine === 'auto' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <input
                type="radio"
                name="docxEngine"
                checked={engine === 'auto'}
                onChange={() => setEngine('auto')}
                className="mt-0.5"
              />
              <div>
                <div className="font-medium">{pick('Automático (Recomendado)', 'Automatic (Recommended)')}</div>
                <div className="text-[14px] text-[var(--text-muted)]">
                  {pick(
                    'Gera o DOCX diretamente no navegador, sem rede nem servidor: usa o modelo .docx do perfil quando existir e o construtor OpenXML nos restantes casos.',
                    'Builds the DOCX directly in the browser without network or server: uses the profile .docx template when present and the OpenXML AST builder otherwise.'
                  )}
                </div>
              </div>
            </label>

            <label
              className="flex items-start gap-2.5 p-2.5 rounded border cursor-pointer"
              style={{
                borderColor: engine === 'ast' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                backgroundColor: engine === 'ast' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <input
                type="radio"
                name="docxEngine"
                checked={engine === 'ast'}
                onChange={() => setEngine('ast')}
                className="mt-0.5"
              />
              <div>
                <div className="font-medium">
                  {pick('Opção TS 1 · OpenXML AST Builder (Offline no Navegador)', 'Option TS 1 · OpenXML AST Builder (Browser Offline)')}
                </div>
                <div className="text-[14px] text-[var(--text-muted)]">
                  {pick(
                    'Constrói secções separadas (Capa/Insígnias, Pré-textuais com Sumário/Resumo, Corpo numerado, Equações/Gráficos em PNG e Referências com recuo deslocado).',
                    'Builds separate sections (Cover/Insignias, Front Matter with TOC/Abstract, numbered Body, PNG Equations/Charts, and hanging-indent References).'
                  )}
                </div>
              </div>
            </label>

            <label
              className="flex items-start gap-2.5 p-2.5 rounded border cursor-pointer"
              style={{
                borderColor: engine === 'template' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                backgroundColor: engine === 'template' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <input
                type="radio"
                name="docxEngine"
                checked={engine === 'template'}
                onChange={() => setEngine('template')}
                className="mt-0.5"
              />
              <div>
                <div className="font-medium">
                  {pick('Opção TS 2 · Template OOXML Patcher (JSZip)', 'Option TS 2 · OOXML Template Patcher (JSZip)')}
                </div>
                <div className="text-[14px] text-[var(--text-muted)]">
                  {pick(
                    'Injeta texto e variáveis no seu template institucional .docx (ou gera pacote OOXML enriquecido com propriedades do perfil).',
                    'Injects content and placeholders into your institutional .docx template (or produces an OOXML package enriched with profile properties).'
                  )}
                </div>
              </div>
            </label>
          </div>

          <div className="flex items-center gap-2 text-[14px] text-[var(--text-subtle)]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)] shrink-0" />
            <span>
              {pick(
                'Exportação direta para Word (.DOCX), LaTeX (abnTeX2 / article + .bib), Projeto .ZIP e Impressão/PDF.',
                'Direct export to Word (.DOCX), LaTeX (abnTeX2 / article + .bib), Project .ZIP, and Print/PDF.'
              )}
            </span>
          </div>
        </div>

        <div
          className="px-5 py-3 border-t flex flex-col gap-2.5"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[14px] text-[var(--text-subtle)] flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" />{' '}
              {pick(`${citations.length} referência(s) na biblioteca`, `${citations.length} reference(s) in library`)}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onPrint && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => {
                    onClose();
                    onPrint();
                  }}
                  className="px-3 py-1.5 rounded border text-sm font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                >
                  <Printer className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  <span>{pick('Imprimir / PDF', 'Print / PDF')}</span>
                </button>
              )}
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportLatex}
                className="px-3 py-1.5 rounded border text-sm font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
              >
                <FileCode2 className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                <span>{pick('Exportar LaTeX (.tex + .bib)', 'Export LaTeX (.tex + .bib)')}</span>
              </button>
              {activeWorkspace && onExportProjectZip && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={async () => {
                    await onExportProjectZip();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded border text-sm font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                >
                  <FileArchive className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  <span>{pick('Projeto .ZIP', 'Project .ZIP')}</span>
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded border text-sm cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {pick('Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportDocx}
              className="px-4 py-1.5 rounded text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              {exporting
                ? pick('A gerar DOCX…', 'Generating DOCX…')
                : pick('Transferir .DOCX', 'Download .DOCX')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
