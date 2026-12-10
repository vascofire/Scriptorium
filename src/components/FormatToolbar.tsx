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
import { ParagraphInspectorPopover } from './ParagraphInspectorPopover';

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
}) => {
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

      {/* MS Word Font Family, Size (pt) & Academic Style Controls — shown ONLY in Academic modes */}
      {isAcademicMode && (
        <>
          <div className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border-hairline)' }} />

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
                ? `Aplicar tipo de letra ao texto selecionado (${effectiveFontFamily})`
                : activeFontFamily !== null
                ? `Fonte local no cursor: ${activeFontFamily} (clique em Repor para seguir o estilo)`
                : `Tipo de letra do documento: ${effectiveFontFamily}`
            }
          >
            <label htmlFor="fontFamilySelect" className="sr-only">
              Selector de tipo de letra (fonte)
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
              className="px-2 py-1 text-xs bg-transparent cursor-pointer max-w-[162px] truncate outline-none"
              style={{
                color: 'var(--text-ink)',
                fontFamily: resolveAcademicFontCss(effectiveFontFamily),
              }}
            >
              {!hasKnownFontFamily && (
                <option value={effectiveFontFamily}>{effectiveFontFamily}</option>
              )}
              <optgroup label="Com Serifa (Clássicas & Teses)">
                {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'serif').map((f) => (
                  <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Sem Serifa (ABNT / APA 7)">
                {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'sans').map((f) => (
                  <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                    {f.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Monoespaçada (Código & Anexos)">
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
                aria-label="Repor fonte padrão do estilo"
                title="Voltar à fonte padrão do estilo"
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
                ? `Tamanho expresso: ${activeFontSizePt} pt (clique em Repor para seguir o estilo)`
                : `Tamanho herdado do estilo (${effectiveDisplayPt} pt). Digite ou escolha outro tamanho em pt.`
            }
          >
            <label htmlFor="fontSizePtInput" className="sr-only">
              Tamanho da fonte em pontos (pt)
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
              className="w-11 px-1.5 py-1 text-xs text-right font-code bg-transparent outline-none"
              style={{ color: 'var(--text-ink)' }}
            />
            <span className="text-[10px] text-[var(--text-subtle)] pr-1 select-none">pt</span>
            <label htmlFor="fontSizePtSelect" className="sr-only">
              Escolher tamanho predefinido em pontos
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
              className="w-5 py-1 text-xs bg-transparent border-l cursor-pointer outline-none"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
              aria-label="Lista de tamanhos em pt"
            >
              <option value="">▾</option>
              {WORD_FONT_SIZE_PT_OPTIONS.map((pt) => (
                <option key={pt} value={pt}>
                  {pt} pt
                </option>
              ))}
              <option value="reset">Tamanho do estilo</option>
            </select>
            {activeFontSizePt !== null && (
              <button
                type="button"
                aria-label="Repor tamanho padrão do estilo"
                title="Voltar ao tamanho padrão do estilo"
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
                Estilo Académico Guardado
              </label>
              <select
                id="academicStyleSelect"
                value={activeAcademicStyle?.id || ''}
                onChange={(e) => onSelectAcademicStyle(e.target.value)}
                title="Escolher estilo tipográfico guardado para o trabalho académico"
                className="px-2 py-1 text-xs rounded border cursor-pointer max-w-[185px] truncate"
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
              title="Definir, personalizar e guardar estilos académicos, parágrafos e micro-tipografia"
              className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent-ink)',
              }}
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" />
              <span className="hidden xl:inline">Estilos…</span>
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
                title="Precisão de parágrafo (entrelinha decimal, avanço em cm, tracking óptico anti-viúva)"
                className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)]"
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
                <span className="hidden xl:inline">Parágrafo…</span>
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
      <button
        type="button"
        data-cmd="superscript"
        aria-label="Sobrescrito"
        title="Sobrescrito (x²)"
        onClick={() => onExecCmd('superscript')}
        className={cmdBtnClass(activeFormats.superscript)}
      >
        <Superscript className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="subscript"
        aria-label="Subscrito"
        title="Subscrito (x₂)"
        onClick={() => onExecCmd('subscript')}
        className={cmdBtnClass(activeFormats.subscript)}
      >
        <Subscript className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="highlight"
        aria-label="Realçar texto"
        title="Realçar texto (Ctrl+Shift+H)"
        onClick={() => onExecCmd('highlight')}
        className={cmdBtnClass(activeFormats.highlight)}
      >
        <Highlighter className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="transformCase"
        aria-label="Alternar maiúsculas e minúsculas"
        title="Alternar Maiúsculas / Minúsculas / Título (Shift+F3)"
        onClick={onTransformCase}
        className={cmdBtnClass()}
      >
        <CaseSensitive className="w-3.5 h-3.5" />
      </button>

      <div className="h-4 w-px mx-1" style={{ backgroundColor: 'var(--border-hairline)' }} />

      {/* Text alignment */}
      <button
        type="button"
        data-cmd="alignLeft"
        aria-label="Alinhar à esquerda"
        title="Alinhar à esquerda (Ctrl+Shift+L)"
        onClick={() => onExecCmd('alignLeft')}
        className={cmdBtnClass(activeTextAlign === 'left')}
      >
        <AlignLeft className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="alignCenter"
        aria-label="Centrar"
        title="Centrar (Ctrl+Shift+E)"
        onClick={() => onExecCmd('alignCenter')}
        className={cmdBtnClass(activeTextAlign === 'center')}
      >
        <AlignCenter className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="alignRight"
        aria-label="Alinhar à direita"
        title="Alinhar à direita (Ctrl+Shift+R)"
        onClick={() => onExecCmd('alignRight')}
        className={cmdBtnClass(activeTextAlign === 'right')}
      >
        <AlignRight className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        data-cmd="alignJustify"
        aria-label="Justificar"
        title="Justificar (Ctrl+Shift+J)"
        onClick={() => onExecCmd('alignJustify')}
        className={cmdBtnClass(activeTextAlign === 'justify')}
      >
        <AlignJustify className="w-3.5 h-3.5" />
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
      {onOpenTableCaption && (
        <button
          type="button"
          aria-label="Legenda da tabela"
          title="Definir legenda numerada da tabela atual (Tabela X)"
          onClick={onOpenTableCaption}
          className={cmdBtnClass()}
        >
          <Captions className="w-3.5 h-3.5" />
        </button>
      )}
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

      {/* Academic Specialist Insertions */}
      <button
        type="button"
        aria-label="Inserir citação bibliográfica"
        title="Inserir Citação (@)"
        onClick={onOpenCitation}
        className={cmdBtnClass()}
      >
        <AtSign className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Inserir nota de rodapé"
        title="Inserir Nota de Rodapé"
        onClick={onOpenFootnote}
        className={cmdBtnClass()}
      >
        <MessageSquarePlus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Editor de equações"
        title="Inserir / Editar Equação (LaTeX)"
        onClick={onOpenEquation}
        className={cmdBtnClass()}
      >
        <Sigma className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Construtor de gráficos e eixo numérico"
        title="Construir Gráfico Cartesiano / Eixo Numérico"
        onClick={onOpenChart}
        className={cmdBtnClass()}
      >
        <LineChart className="w-3.5 h-3.5" />
      </button>
      {onOpenCrossRef && (
        <button
          type="button"
          aria-label="Inserir referência cruzada"
          title="Inserir Referência Cruzada (Figura X / Tabela X)"
          onClick={onOpenCrossRef}
          className={cmdBtnClass()}
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="button"
        aria-label="Quebra de página"
        title="Inserir Quebra de Página"
        onClick={onInsertPageBreak}
        className={cmdBtnClass()}
      >
        <FilePlus className="w-3.5 h-3.5" />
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

      <div className="ml-auto flex items-center gap-1.5">
        <span
          id="workModeBadge"
          title="Modo do documento (escolhido ao criar o arquivo; fixo durante a edição)"
          className="px-2 py-1 text-[11px] rounded border inline-flex items-center gap-1 font-medium select-none"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-muted)',
          }}
        >
          <Lock className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span>
            {(DEFAULT_WORK_MODES.find((m) => m.id === workMode) || DEFAULT_WORK_MODES[0]).shortName}
          </span>
        </span>

        <label htmlFor="orthographySelect" className="sr-only">
          Acordo Ortográfico
        </label>
        <select
          id="orthographySelect"
          value={orthography}
          onChange={(e) => onChangeOrthography(e.target.value as OrthographyMode)}
          title="Variante pt-PT e Acordo Ortográfico"
          className="px-2 py-1 text-[11px] rounded border cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        >
          <option value="ao90">pt-PT · AO90</option>
          <option value="pre-ao90">pt-PT · Pré-AO90</option>
        </select>
      </div>
    </div>
  );
};
