import React from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AtSign,
  Bold,
  Captions,
  CaseSensitive,
  CheckSquare,
  Code,
  Code2,
  Eraser,
  FilePlus,
  GitBranch,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  LineChart,
  Link as LinkIcon,
  Link2,
  List,
  ListOrdered,
  Lock,
  MessageSquarePlus,
  Minus,
  Paintbrush,
  Pilcrow,
  Quote,
  Redo2,
  RotateCcw,
  Search,
  Sigma,
  SlidersHorizontal,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Underline,
  Undo2,
} from 'lucide-react';
import {
  ACADEMIC_FONT_FAMILIES,
  DEFAULT_WORK_MODES,
  resolveAcademicFontCss,
  WORD_FONT_SIZE_PT_OPTIONS,
} from '../data/academicCatalog';
import type {
  AcademicStylePreset,
  OrthographyMode,
  ParagraphPrecisionProps,
  TextAlignMode,
  WorkModeId,
} from '../types/editor';
import { useUiLocale } from '../contexts/UiLocaleContext';
import { getLocalizedWorkMode } from '../utils/i18n';
import { ParagraphInspectorPopover } from './ParagraphInspectorPopover';
import type { FormatPainterMode } from '../utils/formatPainter';

interface FormatToolbarProps {
  activeBlockTag: string;
  activeTextAlign: TextAlignMode;
  activeFontSizePt?: number | null;
  activeFontFamily?: string | null;
  hasSelection?: boolean;
  activeFormats: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikeThrough: boolean;
    inlineCode: boolean;
    superscript: boolean;
    subscript: boolean;
    highlight: boolean;
  };
  workMode: WorkModeId;
  activeAcademicStyle?: AcademicStylePreset;
  academicStyles?: AcademicStylePreset[];
  onSelectAcademicStyle?: (styleId: string) => void;
  onSelectAcademicFontFamily?: (fontFamily: string) => void;
  onOpenAcademicStyleModal?: () => void;
  activeParagraphProps?: ParagraphPrecisionProps;
  activeParagraphMetrics?: {
    words: number;
    chars: number;
    estimatedLines: number;
    hasCustomOverrides: boolean;
  };
  onApplyParagraphProps?: (props: Partial<ParagraphPrecisionProps> | 'reset') => void;
  onCaptureParagraphToStyle?: (props: ParagraphPrecisionProps) => void;
  orthography: OrthographyMode;
  onChangeOrthography: (o: OrthographyMode) => void;
  onExecCmd: (cmd: string, value?: string) => void;
  onToggleInlineCode: () => void;
  onTransformCase: () => void;
  onIndent: () => void;
  onOutdent: () => void;
  onOpenInsertTable: () => void;
  onOpenTableCaption?: () => void;
  onOpenInsertCode: () => void;
  onInsertTaskList: () => void;
  onOpenInsertLink: () => void;
  onOpenInsertImage: () => void;
  onOpenCitation: () => void;
  onOpenFootnote: () => void;
  onOpenEquation: () => void;
  onOpenChart: () => void;
  onOpenCrossRef?: () => void;
  onInsertPageBreak: () => void;
  onOpenSearch: () => void;
  formatPainterMode?: FormatPainterMode;
  formatPainterSummary?: string | null;
  onFormatPainterClick?: (isDoubleClick: boolean) => void;
  onOpenEvolveModal?: () => void;
}

export const FormatToolbar: React.FC<FormatToolbarProps> = ({
  activeBlockTag,
  activeTextAlign,
  activeFontSizePt = null,
  activeFontFamily = null,
  hasSelection = false,
  activeFormats,
  workMode,
  activeAcademicStyle,
  academicStyles = [],
  onSelectAcademicStyle,
  onSelectAcademicFontFamily,
  onOpenAcademicStyleModal,
  activeParagraphProps = {},
  activeParagraphMetrics = { words: 0, chars: 0, estimatedLines: 1, hasCustomOverrides: false },
  onApplyParagraphProps,
  onCaptureParagraphToStyle,
  orthography,
  onChangeOrthography,
  onExecCmd,
  onToggleInlineCode,
  onTransformCase,
  onIndent,
  onOutdent,
  onOpenInsertTable,
  onOpenTableCaption,
  onOpenInsertCode,
  onInsertTaskList,
  onOpenInsertLink,
  onOpenInsertImage,
  onOpenCitation,
  onOpenFootnote,
  onOpenEquation,
  onOpenChart,
  onOpenCrossRef,
  onInsertPageBreak,
  onOpenSearch,
  formatPainterMode = 'off',
  formatPainterSummary = null,
  onFormatPainterClick,
  onOpenEvolveModal,
}) => {
  const { pick, uiLocale } = useUiLocale();
  const isAcademicMode = !!DEFAULT_WORK_MODES.find((m) => m.id === workMode)?.isAcademic;
  const [paraInspectorOpen, setParaInspectorOpen] = React.useState(false);
  const paraInspectorBtnRef = React.useRef<HTMLButtonElement | null>(null);

  const inheritedBlockPt = React.useMemo(() => {
    if (!activeAcademicStyle) return 12;
    if (activeBlockTag === 'H1') return activeAcademicStyle.h1Pt;
    if (activeBlockTag === 'H2') return activeAcademicStyle.h2Pt;
    if (activeBlockTag === 'H3') return activeAcademicStyle.h3Pt;
    if (activeBlockTag === 'H4' || activeBlockTag === 'H5' || activeBlockTag === 'H6') {
      return activeAcademicStyle.h4Pt;
    }
    if (activeBlockTag === 'BLOCKQUOTE') return activeAcademicStyle.longQuotePt;
    return activeAcademicStyle.bodyPt;
  }, [activeAcademicStyle, activeBlockTag]);

  const effectiveDisplayPt = activeFontSizePt ?? inheritedBlockPt;
  const effectiveFontFamily =
    activeFontFamily || activeAcademicStyle?.fontFamily || 'Times New Roman';
  const hasKnownFontFamily = ACADEMIC_FONT_FAMILIES.some(
    (f) => f.id.toLowerCase() === effectiveFontFamily.toLowerCase()
  );
  const [fontSizeDraft, setFontSizeDraft] = React.useState<string>(String(effectiveDisplayPt));

  React.useEffect(() => {
    setFontSizeDraft(String(effectiveDisplayPt));
  }, [effectiveDisplayPt]);

  const commitFontSizeInput = (raw: string) => {
    const parsed = Number(raw.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= 6 && parsed <= 96) {
      onExecCmd('fontSize', String(Math.round(parsed * 2) / 2));
    } else {
      setFontSizeDraft(String(effectiveDisplayPt));
    }
  };

  const cmdBtnClass = (active = false) =>
    `p-1 rounded text-sm transition-colors cursor-pointer shrink-0 ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-elevated)]'
    }`;

  return (
    <div
      className="zen-hide flex flex-wrap items-center gap-0.5 px-2.5 sm:px-3 py-1 border-b shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
      role="toolbar"
      aria-label={pick('Barra de formatação', 'Formatting toolbar')}
    >
      {/* Undo / Redo */}
      <button
        type="button"
        data-cmd="undo"
        aria-label={pick('Desfazer', 'Undo')}
        title={pick('Desfazer (Ctrl+Z)', 'Undo (Ctrl+Z)')}
        onClick={() => onExecCmd('undo')}
        className={cmdBtnClass()}
      >
        <Undo2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="redo"
        aria-label={pick('Refazer', 'Redo')}
        title={pick('Refazer (Ctrl+Y)', 'Redo (Ctrl+Y)')}
        onClick={() => onExecCmd('redo')}
        className={cmdBtnClass()}
      >
        <Redo2 className="w-3.5 h-3.5" />
      </button>
      {onFormatPainterClick && (
        <button
          type="button"
          data-cmd="formatPainter"
          data-testid="format-painter-btn"
          aria-pressed={formatPainterMode !== 'off'}
          aria-label={pick('Pincel de formatação', 'Format painter')}
          title={
            formatPainterMode === 'locked'
              ? pick(
                  `Pincel bloqueado (${formatPainterSummary || 'estilo copiado'}) — clique ou pressione Esc para sair`,
                  `Format painter locked (${formatPainterSummary || 'copied style'}) — click or press Esc to exit`
                )
              : formatPainterMode === 'once'
              ? pick(
                  `Formatação copiada (${formatPainterSummary || 'estilo copiado'}) — selecione texto ou clique num parágrafo · Duplo clique bloqueia`,
                  `Formatting copied (${formatPainterSummary || 'copied style'}) — select text or click a paragraph · Double-click to lock`
                )
              : pick(
                  'Copiar e colar formatação (1 clique: aplicar uma vez · 2 cliques: bloquear · Ctrl+Shift+C / Ctrl+Shift+V)',
                  'Copy and apply formatting (1 click: apply once · 2 clicks: lock · Ctrl+Shift+C / Ctrl+Shift+V)'
                )
          }
          onClick={(e) => {
            onFormatPainterClick(e.detail >= 2);
          }}
          className={`p-1 rounded text-sm transition-colors cursor-pointer shrink-0 ${
            formatPainterMode === 'locked'
              ? 'ring-2 ring-[var(--accent-soft)]'
              : formatPainterMode === 'once'
              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] ring-1 ring-[var(--accent-ink)]/40'
              : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-elevated)]'
          }`}
          style={
            formatPainterMode === 'locked'
              ? {
                  backgroundColor: 'var(--accent-ink)',
                  color: '#FFFFFF',
                }
              : undefined
          }
        >
          <Paintbrush className="w-3.5 h-3.5" />
        </button>
      )}

      <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Block level selector + normal paragraph */}
      <label htmlFor="blockFormatSelect" className="sr-only">
        {pick('Estilo de bloco', 'Block style')}
      </label>
      <select
        id="blockFormatSelect"
        value={activeBlockTag}
        onChange={(e) => onExecCmd('formatBlock', e.target.value)}
        className="px-1.5 py-1 text-sm rounded border cursor-pointer max-w-[144px] min-[1600px]:max-w-[164px] shrink-0"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-ink)',
        }}
      >
        <option value="P">{pick('Parágrafo', 'Paragraph')}</option>
        <option value="H1">{pick('Título 1 (H1)', 'Heading 1 (H1)')}</option>
        <option value="H2">{pick('Subtítulo 2 (H2)', 'Heading 2 (H2)')}</option>
        <option value="H3">{pick('Secção 3 (H3)', 'Heading 3 (H3)')}</option>
        <option value="H4">{pick('Subsecção 4 (H4)', 'Heading 4 (H4)')}</option>
        <option value="H5">{pick('Nível 5 (H5)', 'Heading 5 (H5)')}</option>
        <option value="H6">{pick('Nível 6 (H6)', 'Heading 6 (H6)')}</option>
      </select>
      <button
        type="button"
        data-cmd="paragraph"
        aria-label={pick('Converter para parágrafo normal', 'Convert to normal paragraph')}
        title={pick('Parágrafo normal', 'Normal paragraph')}
        onClick={() => onExecCmd('formatBlock', 'P')}
        className={cmdBtnClass(activeBlockTag === 'P')}
      >
        <Pilcrow className="w-3.5 h-3.5" />
      </button>

      {/* MS Word Font Family, Size (pt) & Academic Style Controls — shown ONLY in Academic modes */}
      {isAcademicMode && (
        <>
          <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

          {/* Font Family Selector (inline selection OR active academic style) */}
          <div
            className="inline-flex items-center rounded border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor:
                activeFontFamily !== null ? 'var(--accent-ink)' : 'var(--border-hairline)',
            }}
            title={
              hasSelection
                ? pick(
                    `Aplicar tipo de letra ao texto selecionado (${effectiveFontFamily})`,
                    `Apply font family to selection (${effectiveFontFamily})`
                  )
                : activeFontFamily !== null
                ? pick(
                    `Fonte local no cursor: ${activeFontFamily} (clique em Repor para seguir o estilo)`,
                    `Local cursor font: ${activeFontFamily} (click Reset to follow document style)`
                  )
                : pick(
                    `Tipo de letra do documento: ${effectiveFontFamily}`,
                    `Document font family: ${effectiveFontFamily}`
                  )
            }
          >
            <label htmlFor="fontFamilySelect" className="sr-only">
              {pick('Selector de tipo de letra (fonte)', 'Font family selector')}
            </label>
            <select
              id="fontFamilySelect"
              value={effectiveFontFamily}
              onChange={(e) => {
                const chosen = e.target.value;
                if (!chosen) return;
                if (hasSelection) {
                  onExecCmd('fontFamily', chosen);
                } else if (activeFontFamily !== null) {
                  onExecCmd('fontFamily', 'reset');
                  onSelectAcademicFontFamily?.(chosen);
                } else {
                  onSelectAcademicFontFamily?.(chosen);
                }
              }}
              className="px-1.5 py-1 text-sm bg-transparent cursor-pointer max-w-[148px] xl:max-w-[164px] min-[1600px]:max-w-[180px] truncate outline-none"
              style={{
                color: 'var(--text-ink)',
                fontFamily: resolveAcademicFontCss(effectiveFontFamily),
              }}
            >
              {!hasKnownFontFamily && (
                <option value={effectiveFontFamily}>{effectiveFontFamily}</option>
              )}
              <optgroup label={pick('Com Serifa (Clássicas & Teses)', 'Serif (Classic & Theses)')}>
                {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'serif').map((f) => (
                  <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label={pick('Sem Serifa (ABNT / APA 7)', 'Sans-Serif (APA 7 / ABNT)')}>
                {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'sans').map((f) => (
                  <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label={pick('Monoespaçada (Código & Anexos)', 'Monospace (Code & Appendices)')}>
                {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'mono').map((f) => (
                  <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
            </select>
            {activeFontFamily !== null && (
              <button
                type="button"
                aria-label={pick('Repor fonte padrão do estilo', 'Reset to style font')}
                title={pick('Voltar à fonte padrão do estilo', 'Revert to style default font')}
                onClick={() => onExecCmd('fontFamily', 'reset')}
                className="px-1 py-1 border-l text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          <div
            className="inline-flex items-center rounded border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor:
                activeFontSizePt !== null ? 'var(--accent-ink)' : 'var(--border-hairline)',
            }}
            title={
              activeFontSizePt !== null
                ? pick(
                    `Tamanho expresso: ${activeFontSizePt} pt (clique em Repor para seguir o estilo)`,
                    `Explicit size: ${activeFontSizePt} pt (click Reset to follow style)`
                  )
                : pick(
                    `Tamanho herdado do estilo (${effectiveDisplayPt} pt). Digite ou escolha outro tamanho em pt.`,
                    `Inherited style size (${effectiveDisplayPt} pt). Type or choose another pt size.`
                  )
            }
          >
            <label htmlFor="fontSizePtInput" className="sr-only">
              {pick('Tamanho da fonte em pontos (pt)', 'Font size in points (pt)')}
            </label>
            <input
              id="fontSizePtInput"
              type="number"
              min={6}
              max={96}
              step={0.5}
              value={fontSizeDraft}
              onChange={(e) => setFontSizeDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitFontSizeInput(fontSizeDraft);
                }
              }}
              onBlur={() => {
                if (Number(fontSizeDraft) !== effectiveDisplayPt) {
                  commitFontSizeInput(fontSizeDraft);
                }
              }}
              className="w-12 px-1.5 py-1 text-sm text-right font-code bg-transparent outline-none"
              style={{ color: 'var(--text-ink)' }}
            />
            <span className="text-[13px] text-[var(--text-subtle)] pr-1 select-none">pt</span>
            <label htmlFor="fontSizePtSelect" className="sr-only">
              {pick('Escolher tamanho predefinido em pontos', 'Choose preset size in points')}
            </label>
            <select
              id="fontSizePtSelect"
              value={
                activeFontSizePt !== null && WORD_FONT_SIZE_PT_OPTIONS.includes(activeFontSizePt)
                  ? String(activeFontSizePt)
                  : ''
              }
              onChange={(e) => {
                if (e.target.value) {
                  onExecCmd('fontSize', e.target.value);
                }
              }}
              className="w-5 py-1 text-sm bg-transparent border-l cursor-pointer outline-none"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
              aria-label={pick('Lista de tamanhos em pt', 'List of sizes in pt')}
            >
              <option value="">▾</option>
              {WORD_FONT_SIZE_PT_OPTIONS.map((pt) => (
                <option key={pt} value={pt}>
                  {pt} pt
                </option>
              ))}
              <option value="reset">{pick('Tamanho do estilo', 'Style default size')}</option>
            </select>
            {activeFontSizePt !== null && (
              <button
                type="button"
                aria-label={pick('Repor tamanho padrão do estilo', 'Reset to style font size')}
                title={pick('Voltar ao tamanho padrão do estilo', 'Revert to style font size')}
                onClick={() => onExecCmd('fontSize', 'reset')}
                className="px-1 py-1 border-l text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          {academicStyles.length > 0 && onSelectAcademicStyle && (
            <>
              <label htmlFor="academicStyleSelect" className="sr-only">
                {pick('Estilo Académico Guardado', 'Saved Academic Style')}
              </label>
              <select
                id="academicStyleSelect"
                value={activeAcademicStyle?.id || ''}
                onChange={(e) => onSelectAcademicStyle(e.target.value)}
                title={pick(
                  'Escolher estilo tipográfico guardado para o trabalho académico',
                  'Select a saved typographic style preset for your academic document'
                )}
                className="px-1.5 py-1 text-sm rounded border cursor-pointer max-w-[168px] xl:max-w-[186px] min-[1600px]:max-w-[204px] truncate shrink-0"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                {academicStyles.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.isBuiltIn ? st.name : `★ ${st.name}`}
                  </option>
                ))}
              </select>
            </>
          )}

          {onOpenAcademicStyleModal && (
            <button
              type="button"
              id="customizeAcademicStylesBtn"
              onClick={onOpenAcademicStyleModal}
              title={pick(
                'Definir, personalizar e guardar estilos académicos, parágrafos e micro-tipografia',
                'Define, customize, and save academic styles, paragraph spacing, and micro-typography'
              )}
              className="px-2 py-1 rounded border text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent-ink)',
              }}
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" />
              <span className="hidden min-[1680px]:inline">{pick('Estilos…', 'Styles…')}</span>
            </button>
          )}

          {onApplyParagraphProps && (
            <>
              <button
                ref={paraInspectorBtnRef}
                type="button"
                id="paragraphPrecisionBtn"
                aria-expanded={paraInspectorOpen}
                onClick={() => setParaInspectorOpen((prev) => !prev)}
                title={pick(
                  'Precisão de parágrafo (entrelinha decimal, avanço em cm, tracking óptico anti-viúva)',
                  'Paragraph precision (decimal line spacing, cm indent, optical anti-widow tracking)'
                )}
                className="px-2 py-1 rounded border text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{
                  backgroundColor: paraInspectorOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor:
                    paraInspectorOpen || activeParagraphMetrics.hasCustomOverrides
                      ? 'var(--accent-ink)'
                      : 'var(--border-hairline)',
                  color:
                    paraInspectorOpen || activeParagraphMetrics.hasCustomOverrides
                      ? 'var(--accent-ink)'
                      : 'var(--text-ink)',
                }}
              >
                <Pilcrow className="w-3 h-3 shrink-0" />
                <span className="hidden min-[1680px]:inline">{pick('Parágrafo…', 'Paragraph…')}</span>
              </button>
              <ParagraphInspectorPopover
                open={paraInspectorOpen}
                anchorRef={paraInspectorBtnRef}
                activeBlockTag={activeBlockTag}
                activeStyle={activeAcademicStyle}
                paragraphProps={activeParagraphProps}
                metrics={activeParagraphMetrics}
                onClose={() => setParaInspectorOpen(false)}
                onApplyParagraphProps={onApplyParagraphProps}
                onCaptureToStyle={(props) => {
                  onCaptureParagraphToStyle?.(props);
                  setParaInspectorOpen(false);
                }}
              />
            </>
          )}
        </>
      )}

      <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Inline styles */}
      <button
        type="button"
        data-cmd="bold"
        aria-label={pick('Negrito', 'Bold')}
        title={pick('Negrito (Ctrl+B)', 'Bold (Ctrl+B)')}
        onClick={() => onExecCmd('bold')}
        className={cmdBtnClass(activeFormats.bold)}
      >
        <Bold className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="italic"
        aria-label={pick('Itálico', 'Italic')}
        title={pick('Itálico (Ctrl+I)', 'Italic (Ctrl+I)')}
        onClick={() => onExecCmd('italic')}
        className={cmdBtnClass(activeFormats.italic)}
      >
        <Italic className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="underline"
        aria-label={pick('Sublinhado', 'Underline')}
        title={pick('Sublinhado (Ctrl+U)', 'Underline (Ctrl+U)')}
        onClick={() => onExecCmd('underline')}
        className={cmdBtnClass(activeFormats.underline)}
      >
        <Underline className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="strikeThrough"
        aria-label={pick('Rasurado', 'Strikethrough')}
        title={pick('Rasurado', 'Strikethrough')}
        onClick={() => onExecCmd('strikeThrough')}
        className={cmdBtnClass(activeFormats.strikeThrough)}
      >
        <Strikethrough className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="inlineCode"
        aria-label={pick('Código em linha', 'Inline code')}
        title={pick('Código em linha (`código`)', 'Inline code (`code`)')}
        onClick={onToggleInlineCode}
        className={cmdBtnClass(activeFormats.inlineCode)}
      >
        <Code2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="superscript"
        aria-label={pick('Sobrescrito', 'Superscript')}
        title={pick('Sobrescrito (x²)', 'Superscript (x²)')}
        onClick={() => onExecCmd('superscript')}
        className={cmdBtnClass(activeFormats.superscript)}
      >
        <Superscript className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="subscript"
        aria-label={pick('Subscrito', 'Subscript')}
        title={pick('Subscrito (x₂)', 'Subscript (x₂)')}
        onClick={() => onExecCmd('subscript')}
        className={cmdBtnClass(activeFormats.subscript)}
      >
        <Subscript className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="highlight"
        aria-label={pick('Realçar texto', 'Highlight text')}
        title={pick('Realçar texto (Ctrl+Shift+H)', 'Highlight text (Ctrl+Shift+H)')}
        onClick={() => onExecCmd('highlight')}
        className={cmdBtnClass(activeFormats.highlight)}
      >
        <Highlighter className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="transformCase"
        aria-label={pick('Alternar maiúsculas e minúsculas', 'Cycle text case')}
        title={pick('Alternar Maiúsculas / Minúsculas / Título (Shift+F3)', 'Cycle UPPER / lower / Title Case (Shift+F3)')}
        onClick={onTransformCase}
        className={cmdBtnClass()}
      >
        <CaseSensitive className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Text alignment */}
      <button
        type="button"
        data-cmd="alignLeft"
        aria-label={pick('Alinhar à esquerda', 'Align left')}
        title={pick('Alinhar à esquerda (Ctrl+Shift+L)', 'Align left (Ctrl+Shift+L)')}
        onClick={() => onExecCmd('alignLeft')}
        className={cmdBtnClass(activeTextAlign === 'left')}
      >
        <AlignLeft className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="alignCenter"
        aria-label={pick('Centrar', 'Align center')}
        title={pick('Centrar (Ctrl+Shift+E)', 'Align center (Ctrl+Shift+E)')}
        onClick={() => onExecCmd('alignCenter')}
        className={cmdBtnClass(activeTextAlign === 'center')}
      >
        <AlignCenter className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="alignRight"
        aria-label={pick('Alinhar à direita', 'Align right')}
        title={pick('Alinhar à direita (Ctrl+Shift+R)', 'Align right (Ctrl+Shift+R)')}
        onClick={() => onExecCmd('alignRight')}
        className={cmdBtnClass(activeTextAlign === 'right')}
      >
        <AlignRight className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="alignJustify"
        aria-label={pick('Justificar', 'Justify')}
        title={pick('Justificar (Ctrl+Shift+J)', 'Justify (Ctrl+Shift+J)')}
        onClick={() => onExecCmd('alignJustify')}
        className={cmdBtnClass(activeTextAlign === 'justify')}
      >
        <AlignJustify className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Lists, Indentation & Quote */}
      <button
        type="button"
        data-cmd="insertUnorderedList"
        aria-label={pick('Lista de marcadores', 'Bulleted list')}
        title={pick('Lista de marcadores', 'Bulleted list')}
        onClick={() => onExecCmd('insertUnorderedList')}
        className={cmdBtnClass()}
      >
        <List className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="insertOrderedList"
        aria-label={pick('Lista numerada', 'Numbered list')}
        title={pick('Lista numerada', 'Numbered list')}
        onClick={() => onExecCmd('insertOrderedList')}
        className={cmdBtnClass()}
      >
        <ListOrdered className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label={pick('Lista de tarefas', 'Task checklist')}
        title={pick('Inserir lista de tarefas', 'Insert task checklist')}
        onClick={onInsertTaskList}
        className={cmdBtnClass()}
      >
        <CheckSquare className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="outdent"
        aria-label={pick('Diminuir indentação', 'Decrease indent')}
        title={pick('Diminuir indentação', 'Decrease indent')}
        onClick={onOutdent}
        className={cmdBtnClass()}
      >
        <IndentDecrease className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="indent"
        aria-label={pick('Aumentar indentação', 'Increase indent')}
        title={pick('Aumentar indentação', 'Increase indent')}
        onClick={onIndent}
        className={cmdBtnClass()}
      >
        <IndentIncrease className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="formatBlock"
        aria-label={pick('Citação', 'Blockquote')}
        title={pick('Citação', 'Blockquote')}
        onClick={() => onExecCmd('formatBlock', 'BLOCKQUOTE')}
        className={cmdBtnClass()}
      >
        <Quote className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Custom Insertions */}
      <button
        type="button"
        aria-label={pick('Inserir tabela', 'Insert table')}
        title={pick('Inserir tabela', 'Insert table')}
        onClick={onOpenInsertTable}
        className={cmdBtnClass()}
      >
        <Table className="w-3.5 h-3.5" />
      </button>
      {onOpenTableCaption && (
        <button
          type="button"
          aria-label={pick('Legenda da tabela', 'Table caption')}
          title={pick('Definir legenda numerada da tabela atual (Tabela X)', 'Set numbered caption for current table (Table X)')}
          onClick={onOpenTableCaption}
          className={cmdBtnClass()}
        >
          <Captions className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="button"
        aria-label={pick('Inserir bloco de código', 'Insert code block')}
        title={pick('Inserir bloco de código', 'Insert code block')}
        onClick={onOpenInsertCode}
        className={cmdBtnClass()}
      >
        <Code className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label={pick('Inserir ligação', 'Insert link')}
        title={pick('Inserir ligação (Ctrl+K)', 'Insert link (Ctrl+K)')}
        onClick={onOpenInsertLink}
        className={cmdBtnClass()}
      >
        <LinkIcon className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label={pick('Inserir imagem', 'Insert image')}
        title={pick('Inserir imagem', 'Insert image')}
        onClick={onOpenInsertImage}
        className={cmdBtnClass()}
      >
        <ImageIcon className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="insertHorizontalRule"
        aria-label={pick('Separador horizontal', 'Horizontal rule')}
        title={pick('Separador horizontal', 'Horizontal rule')}
        onClick={() => onExecCmd('insertHorizontalRule')}
        className={cmdBtnClass()}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="removeFormat"
        aria-label={pick('Limpar formatação', 'Clear formatting')}
        title={pick('Limpar formatação', 'Clear formatting')}
        onClick={() => onExecCmd('removeFormat')}
        className={cmdBtnClass()}
      >
        <Eraser className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Academic Specialist Insertions */}
      <button
        type="button"
        aria-label={pick('Inserir citação bibliográfica', 'Insert bibliographic citation')}
        title={pick('Inserir Citação (@)', 'Insert Citation (@)')}
        onClick={onOpenCitation}
        className={cmdBtnClass()}
      >
        <AtSign className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label={pick('Inserir nota de rodapé', 'Insert footnote')}
        title={pick('Inserir Nota de Rodapé', 'Insert Footnote')}
        onClick={onOpenFootnote}
        className={cmdBtnClass()}
      >
        <MessageSquarePlus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label={pick('Editor de equações', 'Equation editor')}
        title={pick('Inserir / Editar Equação (LaTeX)', 'Insert / Edit Equation (LaTeX)')}
        onClick={onOpenEquation}
        className={cmdBtnClass()}
      >
        <Sigma className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label={pick('Construtor de gráficos e eixo numérico', 'Chart & number line builder')}
        title={pick('Construir Gráfico Cartesiano / Eixo Numérico', 'Build Cartesian Chart / Number Line')}
        onClick={onOpenChart}
        className={cmdBtnClass()}
      >
        <LineChart className="w-3.5 h-3.5" />
      </button>
      {onOpenCrossRef && (
        <button
          type="button"
          aria-label={pick('Inserir referência cruzada', 'Insert cross-reference')}
          title={pick('Inserir Referência Cruzada (Figura X / Tabela X)', 'Insert Cross-Reference (Figure X / Table X)')}
          onClick={onOpenCrossRef}
          className={cmdBtnClass()}
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="button"
        aria-label={pick('Quebra de página', 'Page break')}
        title={pick('Inserir Quebra de Página', 'Insert Page Break')}
        onClick={onInsertPageBreak}
        className={cmdBtnClass()}
      >
        <FilePlus className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-hairline)' }} />

      <button
        type="button"
        aria-label={pick('Procurar e substituir', 'Find and replace')}
        title={pick('Procurar e substituir (Ctrl+F)', 'Find and replace (Ctrl+F)')}
        onClick={onOpenSearch}
        className={cmdBtnClass()}
      >
        <Search className="w-3.5 h-3.5" />
      </button>

      <div className="ml-auto flex items-center gap-1 shrink-0">
        <span
          id="workModeBadge"
          title={pick(
            'Modo do documento (escolhido ao criar o arquivo; fixo durante a edição)',
            'Document mode (chosen on creation; locked during editing)'
          )}
          className="px-2 py-1 text-[14px] rounded border inline-flex items-center gap-1 font-medium select-none"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-muted)',
          }}
        >
          <Lock className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span>
            {(() => {
              const wm = DEFAULT_WORK_MODES.find((m) => m.id === workMode) || DEFAULT_WORK_MODES[0];
              return getLocalizedWorkMode(uiLocale, wm.id, wm).shortName;
            })()}
          </span>
        </span>

        {workMode === 'projeto-pesquisa' && onOpenEvolveModal && (
          <button
            type="button"
            id="evolveProposalBtn"
            onClick={onOpenEvolveModal}
            title={pick(
              'Evoluir este Projeto de Pesquisa para Monografia, Dissertação ou Tese',
              'Evolve this Research Proposal into a Thesis or Dissertation'
            )}
            className="px-2 py-1 text-[14px] rounded border inline-flex items-center gap-1 font-semibold cursor-pointer hover:bg-[var(--accent-soft)] whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--accent-ink)',
              color: 'var(--accent-ink)',
            }}
          >
            <GitBranch className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{pick('Evoluir', 'Evolve')} →</span>
          </button>
        )}

        <label htmlFor="orthographySelect" className="sr-only">
          {pick('Acordo Ortográfico', 'Portuguese Orthography Standard')}
        </label>
        <select
          id="orthographySelect"
          value={orthography}
          onChange={(e) => onChangeOrthography(e.target.value as OrthographyMode)}
          title={pick('Variante pt-PT e Acordo Ortográfico', 'Portuguese Orthography Variant')}
          className="px-2 py-1 text-[14px] rounded border cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        >
          <option value="ao90">pt-PT · AO90</option>
          <option value="pre-ao90">{pick('pt-PT · Pré-AO90', 'pt-PT · Pre-AO90')}</option>
        </select>
      </div>
    </div>
  );
};
