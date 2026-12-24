import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { baseKeymap, setBlockType, toggleMark, wrapIn } from '@tiptap/pm/commands';
import { dropCursor } from '@tiptap/pm/dropcursor';
import { gapCursor } from '@tiptap/pm/gapcursor';
import { history, redo, undo } from '@tiptap/pm/history';
import { keymap } from '@tiptap/pm/keymap';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from '@tiptap/pm/schema-list';
import {
  AllSelection,
  EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { tableEditing } from '@tiptap/pm/tables';
import { Decoration, DecorationSet, EditorView } from '@tiptap/pm/view';
import type {
  ChartBuilderSpec,
  ChartCustomTextItem,
  CitationStyleId,
  CslReference,
  CustomArrowItem,
  DiagnosticIssue,
  EquationSpec,
  InsertItemKind,
  ParagraphPrecisionProps,
  TextAlignMode,
} from '../types/editor';
import {
  computeCitationOrderIndexMap,
  extractCitationMentionTrigger,
  filterCitationMentions,
  formatCitationChipDisplay,
  formatInlineCitation,
  normalizeCitationLocator,
} from '../utils/citations';
import {
  CitationChipPopover,
  type ActiveCitationChipTarget,
} from './CitationChipPopover';
import { detectNextCaseTarget, transformTextForCaseTarget } from '../utils/editorZoom';
import {
  isSectionSemanticRole,
  parseSemanticBlockRole,
  type SectionSemanticRole,
  type SemanticBlockRole,
} from '../utils/rigorousEvaluation';
import {
  changeHeadingLevelDOM,
  computeFocusActiveBlockIndices,
  computeIndentPx,
  getHeadingLevel,
  insertNodeFromPlanDOM,
  moveBlockDOM,
  moveSectionDOM,
  removeNodeFromDOM,
} from '../utils/outline';
import {
  analyzeDocumentSectionStructure,
  computeEditorHeadingNumbering,
  findManualPrefixPunctuationSpan,
  getManualSectionPrefixLength,
} from '../utils/sectionBreakPolicy';
import {
  parseHtmlToPmDoc,
  scriptoriumSchema,
  serializePmDocToHtml,
} from '../utils/prosemirrorSchema';
import {
  captureBlockAttrsSnapshot,
  captureMarkSnapshotsFromRawMarks,
  findWordBoundsAtOffset,
  FORMAT_PAINTER_MARK_NAMES,
  shouldApplyBlockAttrs,
  type FormatPainterMode,
  type FormatPainterSnapshot,
} from '../utils/formatPainter';
import { useUiLocale } from '../contexts/UiLocaleContext';

export interface SelectionContextPayload {
  activeBlockTag: string;
  activeBlockIndex: number;
  activeTextAlign: TextAlignMode;
  activeFontSizePt: number | null;
  activeFontFamily: string | null;
  hasSelection: boolean;
  activeParagraphProps: ParagraphPrecisionProps;
  activeParagraphMetrics: {
    words: number;
    chars: number;
    estimatedLines: number;
    hasCustomOverrides: boolean;
  };
  selectedWords: number;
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
  paragraphCtx: {
    blockTag: string;
    paragraphIndex: number;
    totalParagraphs: number;
    precedingHeading: string;
    paragraphText: string;
    textBeforeCursor: string;
    semanticRole: SemanticBlockRole | null;
    precedingHeadingRole: SectionSemanticRole | null;
  };
}

function applyBlockTextAlign(
  state: EditorState,
  dispatch: ((tr: Transaction) => void) | undefined,
  align: TextAlignMode
): boolean {
  const { from, to } = state.selection;
  let tr = state.tr;
  let changed = false;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === 'paragraph' || node.type.name === 'heading') {
      if (node.attrs.textAlign !== align) {
        tr = tr.setNodeMarkup(pos, undefined, { ...node.attrs, textAlign: align });
        changed = true;
      }
      return false;
    }
    return true;
  });
  if (changed && dispatch) dispatch(tr);
  return changed;
}

function clampOrNull(
  val: number | null | undefined,
  min: number,
  max: number,
  decimals = 3
): number | null | undefined {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (!Number.isFinite(val)) return undefined;
  const clamped = Math.min(max, Math.max(min, val));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

function applyParagraphPrecisionProps(
  state: EditorState,
  dispatch: ((tr: Transaction) => void) | undefined,
  props: Partial<ParagraphPrecisionProps> | 'reset'
): boolean {
  const { from, to } = state.selection;
  let tr = state.tr;
  let changed = false;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === 'paragraph' || node.type.name === 'heading') {
      const nextAttrs =
        props === 'reset'
          ? {
              ...node.attrs,
              textAlign: null,
              lineHeight: null,
              spaceBeforePt: null,
              spaceAfterPt: null,
              firstLineIndentCm: null,
              leftIndentCm: null,
              rightIndentCm: null,
              letterSpacingEm: null,
            }
          : {
              ...node.attrs,
              ...(props.textAlign !== undefined ? { textAlign: props.textAlign } : {}),
              ...(clampOrNull(props.lineHeight, 0.85, 3.5, 2) !== undefined
                ? { lineHeight: clampOrNull(props.lineHeight, 0.85, 3.5, 2) }
                : {}),
              ...(clampOrNull(props.spaceBeforePt, 0, 96, 1) !== undefined
                ? { spaceBeforePt: clampOrNull(props.spaceBeforePt, 0, 96, 1) }
                : {}),
              ...(clampOrNull(props.spaceAfterPt, 0, 96, 1) !== undefined
                ? { spaceAfterPt: clampOrNull(props.spaceAfterPt, 0, 96, 1) }
                : {}),
              ...(clampOrNull(props.firstLineIndentCm, -5, 6, 2) !== undefined
                ? { firstLineIndentCm: clampOrNull(props.firstLineIndentCm, -5, 6, 2) }
                : {}),
              ...(clampOrNull(props.leftIndentCm, 0, 8, 2) !== undefined
                ? { leftIndentCm: clampOrNull(props.leftIndentCm, 0, 8, 2) }
                : {}),
              ...(clampOrNull(props.rightIndentCm, 0, 8, 2) !== undefined
                ? { rightIndentCm: clampOrNull(props.rightIndentCm, 0, 8, 2) }
                : {}),
              ...(clampOrNull(props.letterSpacingEm, -0.08, 0.25, 3) !== undefined
                ? { letterSpacingEm: clampOrNull(props.letterSpacingEm, -0.08, 0.25, 3) }
                : {}),
            };
      tr = tr.setNodeMarkup(pos, undefined, nextAttrs);
      changed = true;
      return false;
    }
    return true;
  });
  if (changed && dispatch) dispatch(tr);
  return changed;
}

function applySelectionCaseTransform(
  state: EditorState,
  dispatch: ((tr: Transaction) => void) | undefined
): boolean {
  const { from, to, empty } = state.selection;
  if (empty) return false;
  const fullText = state.doc.textBetween(from, to, ' ');
  const target = detectNextCaseTarget(fullText);
  if (!target) return false;

  const replacements: { start: number; end: number; text: string; marks: readonly any[] }[] = [];
  let wordOffset = 0;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || !node.text) return true;
    const start = Math.max(from, pos);
    const end = Math.min(to, pos + node.text.length);
    if (start >= end) return true;
    const seg = node.text.slice(start - pos, end - pos);
    const res = transformTextForCaseTarget(seg, target, wordOffset);
    wordOffset += res.wordsProcessed;
    if (res.text !== seg) {
      replacements.push({ start, end, text: res.text, marks: node.marks });
    }
    return true;
  });

  if (replacements.length === 0) return false;
  if (dispatch) {
    let tr = state.tr;
    for (let i = replacements.length - 1; i >= 0; i--) {
      const r = replacements[i];
      tr = tr.replaceWith(r.start, r.end, state.schema.text(r.text, r.marks));
    }
    tr = tr.setSelection(TextSelection.create(tr.doc, from, to));
    dispatch(tr);
  }
  return true;
}

export interface ProseMirrorController {
  getRootElement: () => HTMLElement | null;
  getHtml: () => string;
  setHtml: (html: string) => void;
  focus: () => void;
  execCommand: (cmd: string, val?: string) => void;
  applyParagraphProps: (props: Partial<ParagraphPrecisionProps> | 'reset') => void;
  setActiveBlockSemanticRole: (role: SemanticBlockRole | null) => void;
  scrollToTaggedRole: (role: SemanticBlockRole, occurrenceIndex?: number) => void;
  copyFormatting: () => FormatPainterSnapshot | null;
  applyFormatting: (snapshot: FormatPainterSnapshot) => boolean;
  insertHtml: (html: string) => void;
  appendHtml: (html: string) => void;
  insertPlainText: (text: string) => void;
  getSelectedText: () => string;
  deleteSelection: () => boolean;
  insertCitation: (params: {
    ref: CslReference;
    style: CitationStyleId;
    mode: 'parenthetical' | 'narrative';
    locator?: string;
    numericIndex?: number;
    replaceRange?: { from: number; to: number } | null;
  }) => void;
  renameCitationKey: (oldKey: string, newKey: string) => number;
  insertFootnote: (note: string) => void;
  upsertEquation: (spec: EquationSpec, svgDataUrl: string, editPos?: number | null) => void;
  upsertChartFigure: (spec: ChartBuilderSpec, svgDataUrl: string, editPos?: number | null) => void;
  insertCrossRef: (params: {
    targetType: 'figure' | 'table';
    targetId: string;
    displayText: string;
  }) => void;
  getCurrentTableCaption: () => string | null;
  setCurrentTableCaption: (caption: string) => boolean;
  syncCrossRefs: () => number;
  insertPageBreak: () => void;
  replaceText: (query: string, replacement: string, all?: boolean) => number;
  scrollToBlockIndex: (index: number) => void;
  focusBlockIndex: (index: number) => void;
  moveOutlineSection: (index: number, direction: 'up' | 'down') => boolean;
  moveOutlineBlock: (index: number, direction: 'up' | 'down') => boolean;
  changeOutlineHeadingLevel: (index: number, delta: -1 | 1) => boolean;
  removeOutlineNode: (index: number, includeSectionChildren: boolean) => boolean;
  insertOutlineItem: (
    selectedIndex: number | null,
    kind: InsertItemKind,
    text: string,
    primaryHeadingLevel?: 1 | 2
  ) => boolean;
  normalizeHeadingNumbering: () => number;
}

interface ProseMirrorEditorProps {
  initialHtml: string;
  className?: string;
  focusMode: boolean;
  isolatedRange?: { start: number; end: number } | null;
  numberedSections?: boolean;
  isAbntNumbering?: boolean;
  spellcheckEnabled?: boolean;
  inlineIssueHighlights?: boolean;
  issues: DiagnosticIssue[];
  citations: CslReference[];
  citationStyle: CitationStyleId;
  citationRulesRevision?: number;
  onDocChange: (html: string) => void;
  onSelectionContext: (ctx: SelectionContextPayload) => void;
  onContextMenu: (e: React.MouseEvent<HTMLDivElement>) => void;
  onEditEquation: (spec: EquationSpec, editPos: number) => void;
  onEditChart: (spec: ChartBuilderSpec, editPos: number) => void;
  onOpenCitationModal?: (params?: {
    query?: string;
    replaceRange?: { from: number; to: number };
  }) => void;
  onEditCitationRef?: (ref: CslReference) => void;
  formatPainterMode?: FormatPainterMode;
  onFormatPainterMouseApply?: () => void;
  onFormatPainterShortcut?: (action: 'copy' | 'apply' | 'cancel') => boolean;
}

const decoPluginKey = new PluginKey<{
  focusMode: boolean;
  issues: DiagnosticIssue[];
  isolatedRange: { start: number; end: number } | null;
  numberedSections: boolean;
  isAbntNumbering: boolean;
}>('scriptorium-deco');

function resolveHeadingTextRangeInPm(
  node: Parameters<EditorState['doc']['forEach']>[0] extends (n: infer N, ...args: any[]) => any ? N : any,
  contentStartPos: number,
  startOffset: number,
  endOffset: number
): { from: number; to: number } | null {
  let textPos = 0;
  let pmFrom: number | null = null;
  let pmTo: number | null = null;
  node.descendants((child: any, childOffset: number) => {
    if (pmTo !== null) return false;
    if (child.isText && child.text) {
      const childStart = textPos;
      const childEnd = textPos + child.text.length;
      if (pmFrom === null && startOffset >= childStart && startOffset < childEnd) {
        pmFrom = contentStartPos + childOffset + (startOffset - childStart);
      }
      if (pmFrom !== null && endOffset <= childEnd) {
        pmTo = contentStartPos + childOffset + (endOffset - childStart);
        return false;
      }
      textPos = childEnd;
    } else if (child.isAtom) {
      textPos += child.textContent.length;
    }
    return true;
  });
  if (pmFrom !== null && pmTo !== null && pmTo > pmFrom) {
    return { from: pmFrom, to: pmTo };
  }
  return null;
}

function buildEditorDecorations(
  state: EditorState,
  focusMode: boolean,
  issues: DiagnosticIssue[],
  isolatedRange: { start: number; end: number } | null,
  numberedSections: boolean,
  isAbntNumbering: boolean
): DecorationSet {
  const decos: Decoration[] = [];
  let currentLevel = 1;
  const topBlocks: { pos: number; size: number; isHeading: boolean; level: number; node: any }[] = [];
  const blockDescriptors: { tagName: string; text: string; isPageBreak: boolean }[] = [];

  state.doc.forEach((node, offset) => {
    const isH = node.type.name === 'heading';
    const lvl = isH ? Number(node.attrs.level || 1) : currentLevel;
    if (isH) currentLevel = lvl;
    topBlocks.push({ pos: offset, size: node.nodeSize, isHeading: isH, level: lvl, node });
    blockDescriptors.push({
      tagName: isH ? `H${lvl}` : node.type.name.toUpperCase(),
      text: node.textContent.trim(),
      isPageBreak: node.type.name === 'page_break',
    });

    if (
      node.type.name === 'paragraph' &&
      node.childCount === 1 &&
      node.firstChild?.type.name === 'image'
    ) {
      decos.push(
        Decoration.node(offset, offset + node.nodeSize, {
          class: 'pm-image-only-para',
        })
      );
    }

    const indent = computeIndentPx(lvl);
    if (indent > 0) {
      decos.push(
        Decoration.node(offset, offset + node.nodeSize, {
          style: `margin-left: ${indent}px;`,
        })
      );
    }
  });

  const headingNumbering = computeEditorHeadingNumbering(blockDescriptors, {
    enabled: numberedSections,
    isAbnt: isAbntNumbering,
  });

  headingNumbering.forEach((entry, idx) => {
    const blk = topBlocks[idx];
    if (!blk) return;
    decos.push(
      Decoration.node(blk.pos, blk.pos + blk.size, {
        'data-eff-level': String(entry.effectiveLevel),
        ...(entry.isUnnumbered ? { 'data-unnumbered': 'true' } : {}),
        ...(entry.isDocTitle ? { 'data-doc-title': 'true' } : {}),
      })
    );
    if (entry.visualPrefix) {
      decos.push(
        Decoration.widget(
          blk.pos + 1,
          () => {
            const span = document.createElement('span');
            span.className = 'pm-sec-num';
            span.setAttribute('data-pm-ui-chrome', 'true');
            span.textContent = entry.visualPrefix;
            return span;
          },
          { side: -1, key: `secnum-${idx}-${entry.visualPrefix}` }
        )
      );
    } else if (
      numberedSections &&
      isAbntNumbering &&
      !entry.isUnnumbered &&
      entry.hasManualPrefix
    ) {
      const punctSpan = findManualPrefixPunctuationSpan(blk.node.textContent);
      if (punctSpan) {
        const pmRange = resolveHeadingTextRangeInPm(
          blk.node,
          blk.pos + 1,
          punctSpan.start,
          punctSpan.end
        );
        if (pmRange) {
          decos.push(
            Decoration.inline(pmRange.from, pmRange.to, {
              class: 'pm-abnt-dot-hidden',
            })
          );
        }
      }
    }
  });

  if (isolatedRange) {
    topBlocks.forEach((b, idx) => {
      if (idx < isolatedRange.start || idx >= isolatedRange.end) {
        decos.push(
          Decoration.node(b.pos, b.pos + b.size, {
            class: 'pm-section-hidden',
          })
        );
      }
    });
  }

  if (focusMode && topBlocks.length > 0) {
    const selPos = state.selection.from;
    let activeIdx = topBlocks.findIndex((b) => selPos >= b.pos && selPos < b.pos + b.size);
    if (activeIdx < 0 && selPos >= topBlocks[topBlocks.length - 1].pos) {
      activeIdx = topBlocks.length - 1;
    }
    if (
      activeIdx < 0 ||
      (isolatedRange && (activeIdx < isolatedRange.start || activeIdx >= isolatedRange.end))
    ) {
      activeIdx = isolatedRange ? isolatedRange.start : 0;
    }

    const activeIndices = computeFocusActiveBlockIndices(
      topBlocks.map((b) => ({ tagName: b.isHeading ? `H${b.level}` : 'P' })),
      activeIdx,
      isolatedRange
    );

    topBlocks.forEach((b, idx) => {
      if (isolatedRange && (idx < isolatedRange.start || idx >= isolatedRange.end)) {
        return;
      }
      decos.push(
        Decoration.node(b.pos, b.pos + b.size, {
          class: activeIndices.has(idx) ? 'focus-active' : 'focus-dimmed',
        })
      );
    });
  }

  // Inline issue highlights (first match per diagnostic excerpt to keep performance snappy)
  if (issues.length > 0) {
    const snippets = issues
      .filter((i) => i.excerpt && i.excerpt.length >= 3)
      .slice(0, 18);
    if (snippets.length > 0) {
      state.doc.descendants((node, pos) => {
        if (!node.isText || !node.text) return true;
        for (const issue of snippets) {
          const idx = node.text.toLowerCase().indexOf(issue.excerpt!.toLowerCase());
          if (idx >= 0) {
            const cls =
              issue.severity === 'error'
                ? 'pm-deco-error'
                : issue.severity === 'warning'
                ? 'pm-deco-warn'
                : 'pm-deco-info';
            decos.push(
              Decoration.inline(pos + idx, pos + idx + issue.excerpt!.length, {
                class: cls,
                title: issue.title,
              })
            );
          }
        }
        return true;
      });
    }
  }

  return DecorationSet.create(state.doc, decos);
}

export const ProseMirrorEditor = React.forwardRef<ProseMirrorController, ProseMirrorEditorProps>(
  (
    {
      initialHtml,
      className = '',
      focusMode,
      isolatedRange = null,
      numberedSections = false,
      isAbntNumbering = false,
      spellcheckEnabled = true,
      inlineIssueHighlights = true,
      issues,
      citations,
      citationStyle,
      citationRulesRevision = 0,
      onDocChange,
      onSelectionContext,
      onContextMenu,
      onEditEquation,
      onEditChart,
      onOpenCitationModal,
      onEditCitationRef,
      formatPainterMode = 'off',
      onFormatPainterMouseApply,
      onFormatPainterShortcut,
    },
    ref
  ) => {
    const { pick, uiLocale } = useUiLocale();
    const mountRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const nodeViewRefreshersRef = useRef<Set<() => void>>(new Set());
    const latestCallbacks = useRef({
      onDocChange,
      onSelectionContext,
      onEditEquation,
      onEditChart,
      onOpenCitationModal,
      onEditCitationRef,
      formatPainterMode,
      onFormatPainterMouseApply,
      onFormatPainterShortcut,
      citations,
      citationStyle,
      focusMode,
      isolatedRange,
      numberedSections,
      isAbntNumbering,
      issues: inlineIssueHighlights ? issues : [],
      pick,
      uiLocale,
    });
    latestCallbacks.current = {
      onDocChange,
      onSelectionContext,
      onEditEquation,
      onEditChart,
      onOpenCitationModal,
      onEditCitationRef,
      formatPainterMode,
      onFormatPainterMouseApply,
      onFormatPainterShortcut,
      citations,
      citationStyle,
      focusMode,
      isolatedRange,
      numberedSections,
      isAbntNumbering,
      issues: inlineIssueHighlights ? issues : [],
      pick,
      uiLocale,
    };

    const [mentionState, setMentionState] = useState<{
      query: string;
      from: number;
      to: number;
      top: number;
      left: number;
      inDirectQuote?: boolean;
    } | null>(null);
    const [mentionActiveIndex, setMentionActiveIndex] = useState(0);
    const [mentionLocator, setMentionLocator] = useState('');
    const [activeCitationChip, setActiveCitationChip] =
      useState<ActiveCitationChipTarget | null>(null);
    const dismissedMentionKeyRef = useRef<string | null>(null);
    const mentionKeyboardRef = useRef<{
      active: boolean;
      matches: CslReference[];
      activeIndex: number;
      onSelect: (r: CslReference) => void;
      onDismiss: () => void;
    }>({
      active: false,
      matches: [],
      activeIndex: 0,
      onSelect: () => {},
      onDismiss: () => {},
    });

    const emitContext = (view: EditorView) => {
      const { state } = view;
      const { selection, schema } = state;
      const $from = selection.$from;
      const parent = $from.parent;

      let activeBlockTag = 'P';
      if (parent.type.name === 'heading') activeBlockTag = `H${parent.attrs.level}`;
      else if (parent.type.name === 'code_block') activeBlockTag = 'PRE';
      else {
        for (let d = $from.depth; d > 0; d--) {
          const name = $from.node(d).type.name;
          if (name === 'blockquote') {
            activeBlockTag = 'BLOCKQUOTE';
            break;
          }
          if (name === 'list_item' || name === 'task_item') {
            activeBlockTag = 'LI';
            break;
          }
        }
      }

      const activeMarks = selection.empty
        ? state.storedMarks || $from.marks()
        : [];
      const hasMark = (markName: string) => {
        const markType = schema.marks[markName];
        if (!markType) return false;
        if (selection.empty) return !!markType.isInSet(activeMarks);
        return state.doc.rangeHasMark(selection.from, selection.to, markType);
      };

      // Extract readable text from inline atom nodes (citations, cross-refs)
      const inlineLeafText = (leaf: typeof parent): string => {
        if (leaf.type.name === 'citation') {
          const display = typeof leaf.attrs?.displayText === 'string' ? leaf.attrs.displayText.trim() : '';
          if (display) return display;
          const key = typeof leaf.attrs?.citeKey === 'string' ? leaf.attrs.citeKey.trim() : '';
          const loc = typeof leaf.attrs?.locator === 'string' ? leaf.attrs.locator.trim() : '';
          return key ? (loc ? `(@${key}, ${loc})` : `(@${key})`) : '';
        }
        if (leaf.type.name === 'cross_ref') {
          const display = typeof leaf.attrs?.displayText === 'string' ? leaf.attrs.displayText.trim() : '';
          return display || (leaf.attrs?.targetType === 'table' ? 'Tabela' : 'Figura');
        }
        return '';
      };

      // Compute paragraph stats and exact active heading at or before the cursor block
      const paras: {
        pos: number;
        text: string;
        precedingHeading: string;
        precedingHeadingRole: SectionSemanticRole | null;
      }[] = [];
      let lastH = '';
      let lastHRole: SectionSemanticRole | null = null;
      let cursorHeading = '';
      let cursorHeadingRole: SectionSemanticRole | null = null;
      const blockPos = $from.depth >= 1 ? $from.before(1) : 0;
      state.doc.forEach((node, offset) => {
        if (node.type.name === 'heading') {
          lastH = node.textContent.trim();
          const parsedRole = parseSemanticBlockRole(node.attrs?.semanticRole);
          lastHRole = isSectionSemanticRole(parsedRole) ? parsedRole : null;
          if (offset <= blockPos) {
            cursorHeading = lastH;
            cursorHeadingRole = lastHRole;
          }
        } else if (node.type.name === 'paragraph' || node.type.name === 'blockquote') {
          const txt = node.textBetween(0, node.content.size, ' ', inlineLeafText).trim();
          if (txt) {
            paras.push({
              pos: offset,
              text: txt,
              precedingHeading: lastH,
              precedingHeadingRole: lastHRole,
            });
          }
        }
      });

      const foundParaIdx = paras.findIndex((p) => p.pos === blockPos);
      const pIdx = Math.max(0, foundParaIdx);
      const activePrecedingHeading =
        foundParaIdx >= 0 ? paras[foundParaIdx].precedingHeading : cursorHeading || lastH;
      const activePrecedingHeadingRole =
        foundParaIdx >= 0 ? paras[foundParaIdx].precedingHeadingRole : cursorHeadingRole;
      let activeBlockRole = parseSemanticBlockRole(parent.attrs?.semanticRole);
      if (!activeBlockRole && $from.depth >= 1) {
        for (let d = $from.depth - 1; d >= 1; d -= 1) {
          const anc = $from.node(d);
          if (anc.type.name === 'list_item' || anc.type.name === 'blockquote') {
            const ancRole = parseSemanticBlockRole(anc.attrs?.semanticRole);
            if (ancRole) {
              activeBlockRole = ancRole;
              break;
            }
          }
        }
      }

      const paragraphText = parent.textBetween(0, parent.content.size, ' ', inlineLeafText);
      const textBeforeCursor = parent.textBetween(0, $from.parentOffset, ' ', inlineLeafText);
      const selectedText = selection.empty
        ? ''
        : state.doc.textBetween(selection.from, selection.to, ' ').trim();
      const selectedWords = selectedText ? selectedText.split(/\s+/).filter(Boolean).length : 0;
      const rawAlign = parent.attrs?.textAlign as string | null | undefined;
      const activeTextAlign: TextAlignMode =
        rawAlign === 'center' || rawAlign === 'right' || rawAlign === 'justify' ? rawAlign : 'left';

      let activeFontSizePt: number | null = null;
      const fsMarkType = schema.marks.fontSize;
      if (fsMarkType) {
        if (selection.empty) {
          const foundFs = fsMarkType.isInSet(activeMarks);
          if (foundFs && typeof foundFs.attrs.pt === 'number') {
            activeFontSizePt = foundFs.attrs.pt;
          }
        } else {
          let sawText = false;
          let uniformPt: number | null | undefined = undefined;
          state.doc.nodesBetween(selection.from, selection.to, (node) => {
            if (!node.isText) return true;
            sawText = true;
            const m = fsMarkType.isInSet(node.marks);
            const pt = m && typeof m.attrs.pt === 'number' ? m.attrs.pt : null;
            if (uniformPt === undefined) {
              uniformPt = pt;
            } else if (uniformPt !== pt) {
              uniformPt = null;
            }
            return true;
          });
          activeFontSizePt = sawText && typeof uniformPt === 'number' ? uniformPt : null;
        }
      }

      let activeFontFamily: string | null = null;
      const ffMarkType = schema.marks.fontFamily;
      if (ffMarkType) {
        if (selection.empty) {
          const foundFf = ffMarkType.isInSet(activeMarks);
          if (foundFf && typeof foundFf.attrs.family === 'string' && foundFf.attrs.family) {
            activeFontFamily = foundFf.attrs.family;
          }
        } else {
          let sawText = false;
          let uniformFam: string | null | undefined = undefined;
          state.doc.nodesBetween(selection.from, selection.to, (node) => {
            if (!node.isText) return true;
            sawText = true;
            const m = ffMarkType.isInSet(node.marks);
            const fam = m && typeof m.attrs.family === 'string' && m.attrs.family ? m.attrs.family : null;
            if (uniformFam === undefined) {
              uniformFam = fam;
            } else if (uniformFam !== fam) {
              uniformFam = null;
            }
            return true;
          });
          activeFontFamily = sawText && typeof uniformFam === 'string' ? uniformFam : null;
        }
      }

      const activeParagraphProps: ParagraphPrecisionProps = {
        textAlign:
          rawAlign === 'left' || rawAlign === 'center' || rawAlign === 'right' || rawAlign === 'justify'
            ? rawAlign
            : null,
        lineHeight: typeof parent.attrs?.lineHeight === 'number' ? parent.attrs.lineHeight : null,
        spaceBeforePt: typeof parent.attrs?.spaceBeforePt === 'number' ? parent.attrs.spaceBeforePt : null,
        spaceAfterPt: typeof parent.attrs?.spaceAfterPt === 'number' ? parent.attrs.spaceAfterPt : null,
        firstLineIndentCm:
          typeof parent.attrs?.firstLineIndentCm === 'number' ? parent.attrs.firstLineIndentCm : null,
        leftIndentCm: typeof parent.attrs?.leftIndentCm === 'number' ? parent.attrs.leftIndentCm : null,
        rightIndentCm: typeof parent.attrs?.rightIndentCm === 'number' ? parent.attrs.rightIndentCm : null,
        letterSpacingEm:
          typeof parent.attrs?.letterSpacingEm === 'number' ? parent.attrs.letterSpacingEm : null,
      };
      const hasCustomOverrides = Object.values(activeParagraphProps).some(
        (v) => v !== null && v !== undefined
      );
      const paraWords = paragraphText.trim() ? paragraphText.trim().split(/\s+/).filter(Boolean).length : 0;
      const paraChars = paragraphText.length;
      let estimatedLines = Math.max(1, Math.ceil(paraChars / 74));
      try {
        const blockDom = view.nodeDOM(blockPos) as HTMLElement | null;
        if (blockDom && typeof window !== 'undefined') {
          const cs = window.getComputedStyle(blockDom);
          const lhPx = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) || 16) * 1.5;
          const ptTop = parseFloat(cs.paddingTop) || 0;
          const ptBot = parseFloat(cs.paddingBottom) || 0;
          const contentH = Math.max(0, blockDom.getBoundingClientRect().height - ptTop - ptBot);
          if (lhPx > 0 && contentH > 0) {
            estimatedLines = Math.max(1, Math.round(contentH / lhPx));
          }
        }
      } catch {
        // fallback to char-based estimate
      }

      latestCallbacks.current.onSelectionContext({
        activeBlockTag,
        activeBlockIndex: $from.depth >= 1 ? $from.index(0) : 0,
        activeTextAlign,
        activeFontSizePt,
        activeFontFamily,
        hasSelection: !selection.empty,
        activeParagraphProps,
        activeParagraphMetrics: {
          words: paraWords,
          chars: paraChars,
          estimatedLines,
          hasCustomOverrides,
        },
        selectedWords,
        activeFormats: {
          bold: hasMark('strong'),
          italic: hasMark('em'),
          underline: hasMark('underline'),
          strikeThrough: hasMark('strike'),
          inlineCode: hasMark('code'),
          superscript: hasMark('superscript'),
          subscript: hasMark('subscript'),
          highlight: hasMark('highlight'),
        },
        paragraphCtx: {
          blockTag: activeBlockTag,
          paragraphIndex: pIdx,
          totalParagraphs: Math.max(1, paras.length),
          precedingHeading: activePrecedingHeading,
          paragraphText,
          textBeforeCursor,
          semanticRole: activeBlockRole,
          precedingHeadingRole: activePrecedingHeadingRole,
        },
      });

      // Check @citation trigger in current text before cursor (atom-safe offsets)
      if (selection.empty && parent.isTextblock && parent.type.name !== 'code_block') {
        const beforeWithAtoms = parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC');
        const trigger = extractCitationMentionTrigger(beforeWithAtoms);
        if (trigger) {
          const fromPos = selection.from - trigger.triggerLength;
          const dismissKey = `${fromPos}:${trigger.query}`;
          if (dismissedMentionKeyRef.current === dismissKey) {
            return;
          }
          dismissedMentionKeyRef.current = null;
          const coords = view.coordsAtPos(selection.from);
          const strippedBefore = beforeWithAtoms.slice(
            0,
            Math.max(0, beforeWithAtoms.length - trigger.triggerLength)
          );
          const quoteCharsOpen =
            (strippedBefore.match(/"/g)?.length || 0) % 2 === 1 ||
            (strippedBefore.match(/“/g)?.length || 0) > (strippedBefore.match(/”/g)?.length || 0) ||
            (strippedBefore.match(/«/g)?.length || 0) > (strippedBefore.match(/»/g)?.length || 0);
          const rightAfterQuote = /["”»][.,;:\s(\[]*$/.test(strippedBefore);
          const inDirectQuote =
            activeBlockTag === 'BLOCKQUOTE' || quoteCharsOpen || rightAfterQuote;
          const estimatedHeight = inDirectQuote ? 350 : 325;
          const flipUp =
            coords.bottom + 8 + estimatedHeight > window.innerHeight && coords.top > estimatedHeight;
          const topPos = flipUp
            ? Math.max(12, coords.top - estimatedHeight - 6)
            : Math.min(window.innerHeight - 120, coords.bottom + 6);
          const nextState = {
            query: trigger.query,
            from: fromPos,
            to: selection.from,
            top: topPos,
            left: Math.max(16, Math.min(coords.left, window.innerWidth - 368)),
            inDirectQuote,
          };
          setMentionState((prev) => {
            if (!prev) {
              setMentionLocator('');
              setMentionActiveIndex(0);
            } else if (prev.from !== nextState.from || prev.query !== nextState.query) {
              setMentionActiveIndex(0);
            }
            return nextState;
          });
          return;
        }
      }
      dismissedMentionKeyRef.current = null;
      setMentionState(null);
      setMentionLocator('');
    };

    useEffect(() => {
      if (!mountRef.current) return;

      const decoPlugin = new Plugin({
        key: decoPluginKey,
        state: {
          init: () => ({
            focusMode: latestCallbacks.current.focusMode,
            issues: latestCallbacks.current.issues,
            isolatedRange: latestCallbacks.current.isolatedRange ?? null,
            numberedSections: latestCallbacks.current.numberedSections,
            isAbntNumbering: latestCallbacks.current.isAbntNumbering,
          }),
          apply(tr, prev) {
            const meta = tr.getMeta(decoPluginKey);
            return meta ? { ...prev, ...meta } : prev;
          },
        },
        props: {
          decorations(state) {
            const ps = decoPluginKey.getState(state);
            return buildEditorDecorations(
              state,
              ps?.focusMode ?? false,
              ps?.issues ?? [],
              ps?.isolatedRange ?? null,
              ps?.numberedSections ?? false,
              ps?.isAbntNumbering ?? false
            );
          },
        },
      });

      const crossRefSyncPlugin = new Plugin({
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          const figMap = new Map<string, number>();
          const tblMap = new Map<string, number>();
          let figCount = 0;
          let tblCount = 0;
          newState.doc.descendants((node) => {
            if (node.type.name === 'chart_figure') {
              figCount++;
              let id = node.attrs.figureId || '';
              if (!id && node.attrs.specJson) {
                try {
                  const parsed = JSON.parse(node.attrs.specJson) as { figureId?: string };
                  if (parsed.figureId) id = parsed.figureId;
                } catch {
                  // ignore
                }
              }
              if (id) figMap.set(id, figCount);
              figMap.set(`fig-${figCount}`, figCount);
              return false;
            }
            if (node.type.name === 'table') {
              tblCount++;
              const id = node.attrs.tableId || '';
              if (id) tblMap.set(id, tblCount);
              tblMap.set(`tbl-${tblCount}`, tblCount);
              return false;
            }
            return true;
          });

          let tr = newState.tr;
          let changed = false;
          newState.doc.descendants((node, pos) => {
            if (node.type.name === 'cross_ref') {
              const tType = node.attrs.targetType === 'table' ? 'table' : 'figure';
              const tId = node.attrs.targetId || '';
              const idx = tType === 'table' ? tblMap.get(tId) : figMap.get(tId);
              const kindLabel =
                tType === 'table'
                  ? latestCallbacks.current.pick('Tabela', 'Table')
                  : latestCallbacks.current.pick('Figura', 'Figure');
              const nextLabel = idx ? `${kindLabel} ${idx}` : `${kindLabel} (${tId || '?'})`;
              if (node.attrs.displayText !== nextLabel) {
                tr = tr.setNodeMarkup(pos, undefined, {
                  ...node.attrs,
                  displayText: nextLabel,
                });
                changed = true;
              }
              return false;
            }
            return true;
          });
          if (!changed) return null;
          return tr.setMeta('addToHistory', false);
        },
      });

      const doc = parseHtmlToPmDoc(initialHtml);
      const state = EditorState.create({
        doc,
        schema: scriptoriumSchema,
        plugins: [
          history(),
          keymap({
            'Mod-z': undo,
            'Mod-y': redo,
            'Shift-Mod-z': redo,
            'Mod-b': toggleMark(scriptoriumSchema.marks.strong),
            'Mod-i': toggleMark(scriptoriumSchema.marks.em),
            'Mod-u': toggleMark(scriptoriumSchema.marks.underline),
            'Mod-`': toggleMark(scriptoriumSchema.marks.code),
            'Shift-Mod-h': toggleMark(scriptoriumSchema.marks.highlight),
            'Shift-Mod-l': (s, d) => applyBlockTextAlign(s, d, 'left'),
            'Shift-Mod-e': (s, d) => applyBlockTextAlign(s, d, 'center'),
            'Shift-Mod-r': (s, d) => applyBlockTextAlign(s, d, 'right'),
            'Shift-Mod-j': (s, d) => applyBlockTextAlign(s, d, 'justify'),
            'Shift-Mod-c': () => latestCallbacks.current.onFormatPainterShortcut?.('copy') ?? false,
            'Shift-Mod-v': () => latestCallbacks.current.onFormatPainterShortcut?.('apply') ?? false,
            Escape: () =>
              latestCallbacks.current.formatPainterMode !== 'off'
                ? (latestCallbacks.current.onFormatPainterShortcut?.('cancel') ?? false)
                : false,
            'Shift-F3': (s, d) => applySelectionCaseTransform(s, d),
            Enter: splitListItem(scriptoriumSchema.nodes.list_item),
            Tab: sinkListItem(scriptoriumSchema.nodes.list_item),
            'Shift-Tab': liftListItem(scriptoriumSchema.nodes.list_item),
          }),
          keymap(baseKeymap),
          dropCursor({ color: '#B45309', width: 2 }),
          gapCursor(),
          tableEditing(),
          decoPlugin,
          crossRefSyncPlugin,
        ],
      });

      const decodeSvgElement = (svgDataUrl: string): SVGSVGElement | null => {
        const prefix = 'data:image/svg+xml;charset=utf-8,';
        if (!svgDataUrl || !svgDataUrl.startsWith(prefix)) return null;
        try {
          const svgMarkup = decodeURIComponent(svgDataUrl.slice(prefix.length));
          const parsedDoc = new DOMParser().parseFromString(svgMarkup, 'image/svg+xml');
          const svgEl = parsedDoc.documentElement;
          if (svgEl && svgEl.tagName.toLowerCase() === 'svg') {
            return document.importNode(svgEl, true) as unknown as SVGSVGElement;
          }
        } catch {
          // Fallback to img if SVG parsing fails
        }
        return null;
      };

      const renderEquationMedia = (
        container: HTMLElement,
        svgDataUrl: string,
        latex: string,
        imgClass: string,
        displayMode: boolean
      ) => {
        container.innerHTML = '';
        if (svgDataUrl) {
          const inlineSvg = decodeSvgElement(svgDataUrl);
          if (inlineSvg) {
            inlineSvg.classList.add(imgClass);
            container.appendChild(inlineSvg);
            return;
          }
          const img = document.createElement('img');
          img.src = svgDataUrl;
          img.alt = latex;
          img.className = imgClass;
          container.appendChild(img);
          return;
        }
        if (displayMode) {
          const code = document.createElement('code');
          code.className = 'pm-eq-fallback';
          code.textContent = `$$ ${latex} $$`;
          container.appendChild(code);
        } else {
          container.textContent = `$${latex}$`;
        }
      };

      const view = new EditorView(mountRef.current, {
        state,
        nodeViews: {
          equation_block(initialNode) {
            const dom = document.createElement('div');
            const body = document.createElement('div');
            body.className = 'pm-eq-body';
            const labelSpan = document.createElement('span');
            labelSpan.className = 'pm-eq-label';

            const applyNode = (n: typeof initialNode) => {
              dom.setAttribute('data-type', 'equation');
              dom.setAttribute('data-display', 'true');
              dom.setAttribute('data-latex', n.attrs.latex || '');
              dom.setAttribute('data-label', n.attrs.label || '');
              dom.setAttribute('data-svg', n.attrs.svgDataUrl || '');
              if (n.attrs.fractionSize) {
                dom.setAttribute('data-fraction-size', n.attrs.fractionSize);
              } else {
                dom.removeAttribute('data-fraction-size');
              }
              if (n.attrs.annotationsJson) {
                dom.setAttribute('data-annotations', n.attrs.annotationsJson);
              } else {
                dom.removeAttribute('data-annotations');
              }
              dom.className = n.attrs.annotationsJson
                ? 'pm-equation-block pm-equation-annotated'
                : 'pm-equation-block';
              dom.contentEditable = 'false';
              dom.title = latestCallbacks.current.pick(
                'Duplo clique para editar equação',
                'Double-click to edit equation'
              );
              renderEquationMedia(body, n.attrs.svgDataUrl || '', n.attrs.latex || '', 'pm-eq-block-img', true);
              dom.replaceChildren(body);
              if (n.attrs.label && !n.attrs.annotationsJson) {
                labelSpan.textContent = n.attrs.label;
                dom.appendChild(labelSpan);
              }
            };
            const refreshLocale = () => {
              dom.title = latestCallbacks.current.pick(
                'Duplo clique para editar equação',
                'Double-click to edit equation'
              );
            };
            nodeViewRefreshersRef.current.add(refreshLocale);
            applyNode(initialNode);
            return {
              dom,
              update(updatedNode) {
                if (updatedNode.type.name !== 'equation_block') return false;
                applyNode(updatedNode);
                return true;
              },
              destroy() {
                nodeViewRefreshersRef.current.delete(refreshLocale);
              },
            };
          },
          equation_inline(initialNode) {
            const dom = document.createElement('span');
            const applyNode = (n: typeof initialNode) => {
              dom.setAttribute('data-type', 'equation');
              dom.setAttribute('data-display', 'false');
              dom.setAttribute('data-latex', n.attrs.latex || '');
              dom.setAttribute('data-svg', n.attrs.svgDataUrl || '');
              if (n.attrs.fractionSize) {
                dom.setAttribute('data-fraction-size', n.attrs.fractionSize);
              } else {
                dom.removeAttribute('data-fraction-size');
              }
              if (n.attrs.annotationsJson) {
                dom.setAttribute('data-annotations', n.attrs.annotationsJson);
              } else {
                dom.removeAttribute('data-annotations');
              }
              dom.className = n.attrs.annotationsJson
                ? 'pm-equation-inline pm-equation-annotated'
                : 'pm-equation-inline';
              dom.contentEditable = 'false';
              dom.title = latestCallbacks.current.pick(
                'Duplo clique para editar equação',
                'Double-click to edit equation'
              );
              renderEquationMedia(dom, n.attrs.svgDataUrl || '', n.attrs.latex || '', 'pm-eq-img', false);
            };
            const refreshLocale = () => {
              dom.title = latestCallbacks.current.pick(
                'Duplo clique para editar equação',
                'Double-click to edit equation'
              );
            };
            nodeViewRefreshersRef.current.add(refreshLocale);
            applyNode(initialNode);
            return {
              dom,
              update(updatedNode) {
                if (updatedNode.type.name !== 'equation_inline') return false;
                applyNode(updatedNode);
                return true;
              },
              destroy() {
                nodeViewRefreshersRef.current.delete(refreshLocale);
              },
            };
          },
          image(initialNode, editorView, getPos) {
            let currentNode = initialNode;
            const dom = document.createElement('span');
            dom.className = 'pm-resizable-image-wrap';
            dom.contentEditable = 'false';
            dom.draggable = true;

            const img = document.createElement('img');
            img.className = 'pm-resizable-image';
            img.draggable = false;

            const badge = document.createElement('span');
            badge.className = 'pm-image-size-badge';

            const toolbar = document.createElement('div');
            toolbar.className = 'pm-image-resize-toolbar';
            toolbar.setAttribute('role', 'toolbar');
            toolbar.setAttribute(
              'aria-label',
              latestCallbacks.current.pick('Mover e redimensionar imagem', 'Move and resize image')
            );
            toolbar.setAttribute('data-pm-ui-chrome', 'true');

            const handle = document.createElement('button');
            handle.type = 'button';
            handle.className = 'pm-image-resize-handle';
            handle.setAttribute(
              'aria-label',
              latestCallbacks.current.pick('Arrastar para redimensionar imagem', 'Drag to resize image')
            );
            handle.setAttribute('data-pm-ui-chrome', 'true');
            handle.title = latestCallbacks.current.pick('Arrastar para redimensionar', 'Drag to resize');

            const commitWidth = (nextWidth: number | null) => {
              const pos = typeof getPos === 'function' ? getPos() : undefined;
              if (typeof pos !== 'number') return;
              const clamped =
                typeof nextWidth === 'number' && Number.isFinite(nextWidth)
                  ? Math.max(48, Math.min(1200, Math.round(nextWidth)))
                  : null;
              editorView.dispatch(
                editorView.state.tr.setNodeMarkup(pos, undefined, {
                  ...currentNode.attrs,
                  width: clamped,
                })
              );
            };

            const moveImageBlock = (direction: 'up' | 'down') => {
              const pos = typeof getPos === 'function' ? getPos() : undefined;
              if (typeof pos !== 'number') return;
              const { state } = editorView;
              const doc = state.doc;
              const $pos = doc.resolve(pos);
              if ($pos.depth < 1) return;
              const topIndex = $pos.index(0);
              const parentBlock = $pos.node(1);
              const parentStart = $pos.start(1) - 1;
              const parentEnd = parentStart + parentBlock.nodeSize;
              const isStandalone =
                parentBlock.type.name === 'paragraph' &&
                parentBlock.textContent.trim().length === 0 &&
                parentBlock.childCount === 1;

              const imgNode = doc.nodeAt(pos);
              if (!imgNode || imgNode.type.name !== 'image') return;

              if (isStandalone) {
                if (direction === 'up' && topIndex > 0) {
                  const prevNode = doc.child(topIndex - 1);
                  const prevStart = parentStart - prevNode.nodeSize;
                  let tr = state.tr.delete(parentStart, parentEnd);
                  tr = tr.insert(prevStart, parentBlock);
                  const newImgPos = prevStart + 1;
                  tr = tr.setSelection(NodeSelection.create(tr.doc, newImgPos));
                  editorView.dispatch(tr.scrollIntoView());
                  editorView.focus();
                } else if (direction === 'down' && topIndex < doc.childCount - 1) {
                  const nextNode = doc.child(topIndex + 1);
                  const insertPosAfter = parentStart + nextNode.nodeSize;
                  let tr = state.tr.delete(parentStart, parentEnd);
                  tr = tr.insert(insertPosAfter, parentBlock);
                  const newImgPos = insertPosAfter + 1;
                  tr = tr.setSelection(NodeSelection.create(tr.doc, newImgPos));
                  editorView.dispatch(tr.scrollIntoView());
                  editorView.focus();
                }
              } else {
                const newPara = scriptoriumSchema.nodes.paragraph.create(null, imgNode);
                const deletedFrom = pos;
                const deletedTo = pos + imgNode.nodeSize;
                if (direction === 'up') {
                  let tr = state.tr.delete(deletedFrom, deletedTo);
                  const mappedParentStart = tr.mapping.map(parentStart);
                  tr = tr.insert(mappedParentStart, newPara);
                  tr = tr.setSelection(NodeSelection.create(tr.doc, mappedParentStart + 1));
                  editorView.dispatch(tr.scrollIntoView());
                  editorView.focus();
                } else {
                  let tr = state.tr.delete(deletedFrom, deletedTo);
                  const mappedParentEnd = tr.mapping.map(parentEnd);
                  tr = tr.insert(mappedParentEnd, newPara);
                  tr = tr.setSelection(NodeSelection.create(tr.doc, mappedParentEnd + 1));
                  editorView.dispatch(tr.scrollIntoView());
                  editorView.focus();
                }
              }
            };

            const alignImageBlock = (align: 'left' | 'center' | 'right') => {
              const pos = typeof getPos === 'function' ? getPos() : undefined;
              if (typeof pos !== 'number') return;
              const { state } = editorView;
              const $pos = state.doc.resolve(pos);
              if ($pos.depth < 1) return;
              const parentBlock = $pos.node(1);
              const parentStart = $pos.start(1) - 1;
              if (parentBlock.type.name === 'paragraph') {
                const tr = state.tr.setNodeMarkup(parentStart, undefined, {
                  ...parentBlock.attrs,
                  textAlign: align,
                });
                editorView.dispatch(tr);
                editorView.focus();
              }
            };

            const getContainerMaxWidth = () => {
              const pageEl = dom.closest('.ProseMirror') as HTMLElement | null;
              return Math.max(240, (pageEl?.clientWidth || 640) - 8);
            };

            const applyVisualWidth = (w: number | null) => {
              if (typeof w === 'number' && Number.isFinite(w) && w >= 40) {
                img.style.width = `${Math.round(w)}px`;
                img.style.height = 'auto';
                img.setAttribute('data-width', String(Math.round(w)));
                badge.textContent = `${Math.round(w)} px`;
              } else {
                img.style.width = '';
                img.style.height = 'auto';
                img.removeAttribute('data-width');
                badge.textContent = latestCallbacks.current.pick('Original', 'Original');
              }
            };

            const btnLocaleUpdaters: Array<() => void> = [];
            const mkBtn = (
              getLabel: () => string,
              getTitle: () => string,
              onClick: () => void
            ) => {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'pm-image-resize-btn';
              const syncText = () => {
                const ttl = getTitle();
                btn.textContent = getLabel();
                btn.title = ttl;
                btn.setAttribute('aria-label', ttl);
              };
              syncText();
              btnLocaleUpdaters.push(syncText);
              btn.addEventListener('mousedown', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
              });
              btn.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                onClick();
              });
              return btn;
            };

            toolbar.appendChild(
              mkBtn(
                () => '↑',
                () => latestCallbacks.current.pick('Mover imagem acima', 'Move image up'),
                () => moveImageBlock('up')
              )
            );
            toolbar.appendChild(
              mkBtn(
                () => '↓',
                () => latestCallbacks.current.pick('Mover imagem abaixo', 'Move image down'),
                () => moveImageBlock('down')
              )
            );
            toolbar.appendChild(
              mkBtn(
                () => latestCallbacks.current.pick('Esq', 'Left'),
                () => latestCallbacks.current.pick('Alinhar imagem à esquerda', 'Align image left'),
                () => alignImageBlock('left')
              )
            );
            toolbar.appendChild(
              mkBtn(
                () => latestCallbacks.current.pick('Centro', 'Center'),
                () => latestCallbacks.current.pick('Centrar imagem', 'Center image'),
                () => alignImageBlock('center')
              )
            );
            toolbar.appendChild(
              mkBtn(
                () => latestCallbacks.current.pick('Dir', 'Right'),
                () => latestCallbacks.current.pick('Alinhar imagem à direita', 'Align image right'),
                () => alignImageBlock('right')
              )
            );

            [
              { label: '25%', frac: 0.25 },
              { label: '50%', frac: 0.5 },
              { label: '75%', frac: 0.75 },
              { label: '100%', frac: 1 },
            ].forEach(({ label, frac }) => {
              toolbar.appendChild(
                mkBtn(
                  () => label,
                  () =>
                    latestCallbacks.current.pick(
                      `Redimensionar imagem para ${label}`,
                      `Resize image to ${label}`
                    ),
                  () => {
                    commitWidth(Math.round(getContainerMaxWidth() * frac));
                  }
                )
              );
            });
            toolbar.appendChild(
              mkBtn(
                () => '−',
                () =>
                  latestCallbacks.current.pick(
                    'Diminuir largura em 24 px',
                    'Decrease width by 24 px'
                  ),
                () => {
                  const cur = currentNode.attrs.width || img.getBoundingClientRect().width || 320;
                  commitWidth(cur - 24);
                }
              )
            );
            toolbar.appendChild(
              mkBtn(
                () => '+',
                () =>
                  latestCallbacks.current.pick(
                    'Aumentar largura em 24 px',
                    'Increase width by 24 px'
                  ),
                () => {
                  const cur = currentNode.attrs.width || img.getBoundingClientRect().width || 320;
                  commitWidth(cur + 24);
                }
              )
            );
            toolbar.appendChild(
              mkBtn(
                () => latestCallbacks.current.pick('Repor', 'Reset'),
                () => latestCallbacks.current.pick('Repor tamanho original', 'Reset original size'),
                () => commitWidth(null)
              )
            );
            toolbar.appendChild(badge);

            dom.addEventListener('click', (ev) => {
              const target = ev.target as HTMLElement | null;
              if (target && (toolbar.contains(target) || handle.contains(target))) return;
              const pos = typeof getPos === 'function' ? getPos() : undefined;
              if (typeof pos === 'number') {
                const tr = editorView.state.tr.setSelection(
                  NodeSelection.create(editorView.state.doc, pos)
                );
                editorView.dispatch(tr);
                editorView.focus();
                ev.stopPropagation();
              }
            });

            handle.addEventListener('pointerdown', (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              dom.draggable = false;
              const startX = ev.clientX;
              const startWidth =
                currentNode.attrs.width || img.getBoundingClientRect().width || 320;
              const maxWidth = getContainerMaxWidth();
              let latestWidth = Math.round(startWidth);
              dom.classList.add('is-resizing');

              const onMove = (moveEv: PointerEvent) => {
                const dx = moveEv.clientX - startX;
                latestWidth = Math.max(48, Math.min(maxWidth, Math.round(startWidth + dx)));
                applyVisualWidth(latestWidth);
              };

              const onUp = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                dom.classList.remove('is-resizing');
                dom.draggable = true;
                commitWidth(latestWidth);
              };

              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
            });

            const applyNode = (n: typeof initialNode) => {
              currentNode = n;
              img.src = n.attrs.src || '';
              img.alt = n.attrs.alt || '';
              img.title = n.attrs.title || '';
              applyVisualWidth(typeof n.attrs.width === 'number' ? n.attrs.width : null);
            };

            const refreshLocale = () => {
              toolbar.setAttribute(
                'aria-label',
                latestCallbacks.current.pick('Mover e redimensionar imagem', 'Move and resize image')
              );
              handle.setAttribute(
                'aria-label',
                latestCallbacks.current.pick('Arrastar para redimensionar imagem', 'Drag to resize image')
              );
              handle.title = latestCallbacks.current.pick(
                'Arrastar para redimensionar',
                'Drag to resize'
              );
              btnLocaleUpdaters.forEach((fn) => fn());
              applyVisualWidth(
                typeof currentNode.attrs.width === 'number' ? currentNode.attrs.width : null
              );
            };
            nodeViewRefreshersRef.current.add(refreshLocale);

            dom.appendChild(img);
            dom.appendChild(toolbar);
            dom.appendChild(handle);
            applyNode(initialNode);

            return {
              dom,
              update(updatedNode) {
                if (updatedNode.type.name !== 'image') return false;
                applyNode(updatedNode);
                return true;
              },
              selectNode() {
                dom.classList.add('is-selected');
              },
              deselectNode() {
                dom.classList.remove('is-selected');
              },
              stopEvent(event) {
                const target = event.target as HTMLElement | null;
                return Boolean(
                  target && (toolbar.contains(target) || handle.contains(target))
                );
              },
              ignoreMutation() {
                return true;
              },
              destroy() {
                nodeViewRefreshersRef.current.delete(refreshLocale);
              },
            };
          },
        },
        attributes: {
          id: 'editorCanvas',
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': latestCallbacks.current.pick(
            'Área de edição do artigo',
            'Document editing area'
          ),
          spellcheck: spellcheckEnabled ? 'true' : 'false',
        },
        dispatchTransaction(tr) {
          const nextState = view.state.apply(tr);
          view.updateState(nextState);
          if (tr.docChanged) {
            const html = serializePmDocToHtml(nextState.doc);
            latestCallbacks.current.onDocChange(html);
          }
          if (tr.docChanged || tr.selectionSet) {
            emitContext(view);
          }
        },
        handleKeyDown(_v, event) {
          const mk = mentionKeyboardRef.current;
          if (!mk.active) return false;
          if (event.key === 'Escape') {
            event.preventDefault();
            mk.onDismiss();
            return true;
          }
          if (mk.matches.length > 0) {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setMentionActiveIndex((prev) => (prev + 1) % mk.matches.length);
              return true;
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              setMentionActiveIndex((prev) => (prev - 1 + mk.matches.length) % mk.matches.length);
              return true;
            }
            if (event.key === 'Enter' || event.key === 'Tab') {
              event.preventDefault();
              const targetRef =
                mk.matches[Math.min(mk.activeIndex, mk.matches.length - 1)] || mk.matches[0];
              if (targetRef) mk.onSelect(targetRef);
              return true;
            }
          }
          return false;
        },
        handleDOMEvents: {
          mousedown(v, event) {
            const target = event.target as HTMLElement | null;
            if (target && target.tagName === 'INPUT' && target.getAttribute('type') === 'checkbox') {
              const li = target.closest('li[data-checked]');
              if (li) {
                const pos = v.posAtDOM(li, 0);
                const resolved = v.state.doc.resolve(Math.max(0, pos - 1));
                for (let d = resolved.depth; d >= 0; d--) {
                  const n = resolved.node(d);
                  if (n.type.name === 'task_item') {
                    const nodePos = resolved.before(d);
                    v.dispatch(
                      v.state.tr.setNodeMarkup(nodePos, undefined, {
                        ...n.attrs,
                        checked: !n.attrs.checked,
                      })
                    );
                    event.preventDefault();
                    return true;
                  }
                }
              }
            }
            return false;
          },
          click(v, event) {
            const target = event.target as HTMLElement | null;
            const chipEl = target?.closest('[data-type="citation"]') as HTMLElement | null;
            if (!chipEl) return false;
            const sel = v.state.selection;
            if (!sel.empty && !(sel instanceof NodeSelection)) return false;
            const rawPos = v.posAtDOM(chipEl, 0);
            let exactPos = rawPos;
            let node = v.state.doc.nodeAt(exactPos);
            if ((!node || node.type.name !== 'citation') && rawPos > 0) {
              const prevNode = v.state.doc.nodeAt(rawPos - 1);
              if (prevNode && prevNode.type.name === 'citation') {
                exactPos = rawPos - 1;
                node = prevNode;
              }
            }
            if (!node || node.type.name !== 'citation') return false;
            const rect = chipEl.getBoundingClientRect();
            const estimatedH = 270;
            const flipUp =
              rect.bottom + 8 + estimatedH > window.innerHeight && rect.top > estimatedH;
            const topPos = flipUp
              ? Math.max(12, rect.top - estimatedH - 6)
              : Math.min(window.innerHeight - 120, rect.bottom + 6);
            const leftPos = Math.max(16, Math.min(rect.left, window.innerWidth - 336));
            const citeKey = String(node.attrs.citeKey || '');
            const mode = node.attrs.mode === 'narrative' ? 'narrative' : 'parenthetical';
            const locator = String(node.attrs.locator || '');
            const keysInDoc: string[] = [];
            v.state.doc.descendants((n) => {
              if (n.type.name === 'citation') {
                keysInDoc.push(String(n.attrs.citeKey || ''));
                return false;
              }
              return true;
            });
            const orderMap = computeCitationOrderIndexMap(keysInDoc);
            setMentionState(null);
            setActiveCitationChip({
              pos: exactPos,
              citeKey,
              mode,
              locator,
              numericIndex: orderMap.get(citeKey) ?? 1,
              top: topPos,
              left: leftPos,
            });
            return true;
          },
          dblclick(v, event) {
            const target = event.target as HTMLElement | null;
            if (!target) return false;
            const eqEl = target.closest('[data-type="equation"]') as HTMLElement | null;
            if (eqEl) {
              const rawPos = v.posAtDOM(eqEl, 0);
              let exactPos = rawPos;
              let node = v.state.doc.nodeAt(exactPos);
              if ((!node || node.type.name.indexOf('equation') === -1) && rawPos > 0) {
                const prevNode = v.state.doc.nodeAt(rawPos - 1);
                if (prevNode && prevNode.type.name.indexOf('equation') !== -1) {
                  exactPos = rawPos - 1;
                  node = prevNode;
                }
              }
              const latex = eqEl.getAttribute('data-latex') || node?.attrs?.latex || '';
              const displayMode = eqEl.getAttribute('data-display') !== 'false';
              const label = eqEl.getAttribute('data-label') || node?.attrs?.label || '';
              const rawFracSize = eqEl.getAttribute('data-fraction-size') || node?.attrs?.fractionSize || '';
              const fractionSize =
                rawFracSize === 'normal' || rawFracSize === 'reduced' ? rawFracSize : undefined;
              let customTexts: ChartCustomTextItem[] | undefined;
              let customArrows: CustomArrowItem[] | undefined;
              const rawAnnotations =
                eqEl.getAttribute('data-annotations') || node?.attrs?.annotationsJson || '';
              if (rawAnnotations) {
                try {
                  const parsed = JSON.parse(rawAnnotations) as {
                    customTexts?: ChartCustomTextItem[];
                    customArrows?: CustomArrowItem[];
                  };
                  if (Array.isArray(parsed?.customTexts) && parsed.customTexts.length > 0) {
                    customTexts = parsed.customTexts;
                  }
                  if (Array.isArray(parsed?.customArrows) && parsed.customArrows.length > 0) {
                    customArrows = parsed.customArrows;
                  }
                } catch {
                  // ignore malformed annotations JSON
                }
              }
              latestCallbacks.current.onEditEquation(
                {
                  latex,
                  displayMode,
                  label,
                  ...(fractionSize ? { fractionSize } : {}),
                  ...(customTexts ? { customTexts } : {}),
                  ...(customArrows ? { customArrows } : {}),
                },
                Math.max(0, exactPos)
              );
              return true;
            }
            const chartEl = target.closest('[data-type="chart-figure"]') as HTMLElement | null;
            if (chartEl) {
              const rawPos = v.posAtDOM(chartEl, 0);
              let exactPos = rawPos;
              let node = v.state.doc.nodeAt(exactPos);
              if ((!node || node.type.name !== 'chart_figure') && rawPos > 0) {
                const prevNode = v.state.doc.nodeAt(rawPos - 1);
                if (prevNode && prevNode.type.name === 'chart_figure') {
                  exactPos = rawPos - 1;
                  node = prevNode;
                }
              }
              const specRaw = chartEl.getAttribute('data-spec') || node?.attrs?.specJson;
              if (specRaw) {
                try {
                  const spec = JSON.parse(specRaw) as ChartBuilderSpec;
                  latestCallbacks.current.onEditChart(spec, Math.max(0, exactPos));
                  return true;
                } catch {
                  // ignore malformed spec
                }
              }
            }
            return false;
          },
          dragover(v, event) {
            const types = Array.from(event.dataTransfer?.types || []);
            if (types.includes('application/x-scriptorium-note-html')) {
              event.preventDefault();
              if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
              const coords = v.posAtCoords({ left: event.clientX, top: event.clientY });
              if (coords) {
                try {
                  v.dispatch(
                    v.state.tr.setSelection(TextSelection.near(v.state.doc.resolve(coords.pos)))
                  );
                } catch {
                  // ignore out-of-range coords
                }
              }
              return true;
            }
            return false;
          },
          mouseup(_v, event) {
            if (event.button !== 0) return false;
            if (latestCallbacks.current.formatPainterMode === 'off') return false;
            const target = event.target as HTMLElement | null;
            if (target?.closest('[data-pm-ui-chrome="true"]')) return false;
            window.setTimeout(() => {
              latestCallbacks.current.onFormatPainterMouseApply?.();
            }, 0);
            return false;
          },
          drop(v, event) {
            const noteHtml = event.dataTransfer?.getData('application/x-scriptorium-note-html');
            if (!noteHtml) return false;
            event.preventDefault();
            const fragDoc = parseHtmlToPmDoc(noteHtml);
            const coords = v.posAtCoords({ left: event.clientX, top: event.clientY });
            const { state } = v;
            let tr = state.tr;
            if (coords) {
              try {
                tr = tr.setSelection(TextSelection.near(state.doc.resolve(coords.pos)));
              } catch {
                // fall back to current selection
              }
            }
            const firstChild = fragDoc.firstChild;
            if (fragDoc.childCount === 1 && firstChild?.type.name === 'paragraph') {
              tr = tr.replaceSelectionWith(firstChild.content as any, false);
            } else {
              tr = tr.replaceSelectionWith(fragDoc.content as any, false);
            }
            v.dispatch(tr.scrollIntoView());
            v.focus();
            return true;
          },
        },
      });

      viewRef.current = view;
      emitContext(view);

      return () => {
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const isoStart = isolatedRange?.start ?? null;
    const isoEnd = isolatedRange?.end ?? null;

    // Push decoration updates when focusMode, inlineIssueHighlights, issues, isolatedRange, or numbering change
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch(
        view.state.tr.setMeta(decoPluginKey, {
          focusMode,
          issues: inlineIssueHighlights ? issues : [],
          isolatedRange:
            isoStart !== null && isoEnd !== null ? { start: isoStart, end: isoEnd } : null,
          numberedSections,
          isAbntNumbering,
        })
      );
    }, [focusMode, inlineIssueHighlights, issues, isoStart, isoEnd, numberedSections, isAbntNumbering]);

    // Sync browser spellcheck attribute
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dom.spellcheck = spellcheckEnabled;
      view.dom.setAttribute('spellcheck', spellcheckEnabled ? 'true' : 'false');
    }, [spellcheckEnabled]);

    // Sync locale attributes on ProseMirror host & active nodeViews
    useEffect(() => {
      const view = viewRef.current;
      if (view) {
        view.dom.setAttribute(
          'aria-label',
          pick('Área de edição do artigo', 'Document editing area')
        );
      }
      nodeViewRefreshersRef.current.forEach((fn) => fn());
    }, [uiLocale, pick]);

    // Live-sync all inline citation chips whenever library entries or active style change
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const nodesToCheck: Array<{
        pos: number;
        attrs: Record<string, any>;
        citeKey: string;
        mode: 'parenthetical' | 'narrative';
        locator: string;
        displayText: string;
      }> = [];
      const keysInDoc: string[] = [];
      view.state.doc.descendants((node, pos) => {
        if (node.type.name === 'citation') {
          const citeKey = String(node.attrs.citeKey || '');
          keysInDoc.push(citeKey);
          nodesToCheck.push({
            pos,
            attrs: node.attrs,
            citeKey,
            mode: node.attrs.mode === 'narrative' ? 'narrative' : 'parenthetical',
            locator: String(node.attrs.locator || ''),
            displayText: String(node.attrs.displayText || ''),
          });
          return false;
        }
        return true;
      });
      if (nodesToCheck.length === 0) return;
      const orderMap = computeCitationOrderIndexMap(keysInDoc);
      let tr = view.state.tr;
      let changed = false;
      for (const item of nodesToCheck) {
        const nextDisplay = formatCitationChipDisplay({
          citeKey: item.citeKey,
          mode: item.mode,
          locator: item.locator,
          citations,
          style: citationStyle,
          numericIndex: orderMap.get(item.citeKey) ?? 1,
        });
        if (nextDisplay !== item.displayText) {
          tr = tr.setNodeMarkup(item.pos, undefined, {
            ...item.attrs,
            displayText: nextDisplay,
          });
          changed = true;
        }
      }
      if (changed) {
        tr.setMeta('addToHistory', false);
        view.dispatch(tr);
      }
    }, [citations, citationStyle, citationRulesRevision]);

    const applyDomMutatedDoc = (mutator: (container: HTMLElement) => boolean): boolean => {
      const view = viewRef.current;
      if (!view) return false;
      const container = document.createElement('div');
      container.innerHTML = serializePmDocToHtml(view.state.doc);
      const changed = mutator(container);
      if (!changed) return false;
      const nextDoc = parseHtmlToPmDoc(container.innerHTML);
      const tr = view.state.tr.replaceWith(0, view.state.doc.content.size, nextDoc.content);
      view.dispatch(tr);
      return true;
    };

    useImperativeHandle(ref, () => ({
      getRootElement: () => viewRef.current?.dom || null,
      getHtml: () => {
        const view = viewRef.current;
        return view ? serializePmDocToHtml(view.state.doc) : '';
      },
      setHtml: (html: string) => {
        const view = viewRef.current;
        if (!view) return;
        const nextDoc = parseHtmlToPmDoc(html);
        const tr = view.state.tr.replaceWith(0, view.state.doc.content.size, nextDoc.content);
        tr.setSelection(TextSelection.atStart(tr.doc));
        view.dispatch(tr);
      },
      focus: () => {
        viewRef.current?.focus();
      },
      execCommand: (cmd: string, val?: string) => {
        const view = viewRef.current;
        if (!view) return;
        const { state, dispatch } = view;
        const { marks, nodes } = scriptoriumSchema;
        view.focus();

        switch (cmd) {
          case 'bold':
            toggleMark(marks.strong)(state, dispatch);
            break;
          case 'italic':
            toggleMark(marks.em)(state, dispatch);
            break;
          case 'underline':
            toggleMark(marks.underline)(state, dispatch);
            break;
          case 'strikeThrough':
            toggleMark(marks.strike)(state, dispatch);
            break;
          case 'inlineCode':
            toggleMark(marks.code)(state, dispatch);
            break;
          case 'superscript':
            toggleMark(marks.superscript)(state, dispatch);
            break;
          case 'subscript':
            toggleMark(marks.subscript)(state, dispatch);
            break;
          case 'highlight':
            toggleMark(marks.highlight)(state, dispatch);
            break;
          case 'fontSize': {
            const fsMark = marks.fontSize;
            if (!fsMark) break;
            if (!val || val === 'reset') {
              let tr = state.tr;
              if (state.selection.empty) {
                const current = state.storedMarks || state.selection.$from.marks();
                tr = tr.setStoredMarks(current.filter((m) => m.type !== fsMark));
              } else {
                tr = tr.removeMark(state.selection.from, state.selection.to, fsMark);
              }
              dispatch(tr);
              break;
            }
            const pt = Number(val);
            if (!Number.isFinite(pt) || pt < 6 || pt > 96) break;
            const mark = fsMark.create({ pt });
            let tr = state.tr;
            if (state.selection.empty) {
              tr = tr.addStoredMark(mark);
            } else {
              tr = tr
                .removeMark(state.selection.from, state.selection.to, fsMark)
                .addMark(state.selection.from, state.selection.to, mark);
            }
            dispatch(tr);
            break;
          }
          case 'fontFamily': {
            const ffMark = marks.fontFamily;
            if (!ffMark) break;
            if (!val || val === 'reset') {
              let tr = state.tr;
              if (state.selection.empty) {
                const current = state.storedMarks || state.selection.$from.marks();
                tr = tr.setStoredMarks(current.filter((m) => m.type !== ffMark));
              } else {
                tr = tr.removeMark(state.selection.from, state.selection.to, ffMark);
              }
              dispatch(tr);
              break;
            }
            const fam = val.trim();
            if (!fam) break;
            const mark = ffMark.create({ family: fam });
            let tr = state.tr;
            if (state.selection.empty) {
              tr = tr.addStoredMark(mark);
            } else {
              tr = tr
                .removeMark(state.selection.from, state.selection.to, ffMark)
                .addMark(state.selection.from, state.selection.to, mark);
            }
            dispatch(tr);
            break;
          }
          case 'alignLeft':
            applyBlockTextAlign(state, dispatch, 'left');
            break;
          case 'alignCenter':
            applyBlockTextAlign(state, dispatch, 'center');
            break;
          case 'alignRight':
            applyBlockTextAlign(state, dispatch, 'right');
            break;
          case 'alignJustify':
            applyBlockTextAlign(state, dispatch, 'justify');
            break;
          case 'selectAll':
            dispatch(state.tr.setSelection(new AllSelection(state.doc)));
            break;
          case 'transformCase':
            applySelectionCaseTransform(state, dispatch);
            break;
          case 'undo':
            undo(state, dispatch);
            break;
          case 'redo':
            redo(state, dispatch);
            break;
          case 'formatBlock': {
            const tag = (val || 'P').replace(/[<>]/g, '').toUpperCase();
            const hLvl = getHeadingLevel(tag);
            if (hLvl !== null) {
              setBlockType(nodes.heading, { level: hLvl })(state, dispatch);
            } else if (tag === 'BLOCKQUOTE') {
              wrapIn(nodes.blockquote)(state, dispatch);
            } else if (tag === 'PRE') {
              setBlockType(nodes.code_block)(state, dispatch);
            } else {
              setBlockType(nodes.paragraph)(state, dispatch);
            }
            break;
          }
          case 'insertUnorderedList':
            wrapInList(nodes.bullet_list)(state, dispatch);
            break;
          case 'insertOrderedList':
            wrapInList(nodes.ordered_list)(state, dispatch);
            break;
          case 'insertTaskList':
            wrapInList(nodes.task_list)(state, dispatch);
            break;
          case 'insertHorizontalRule': {
            const hr = nodes.horizontal_rule.create();
            const { $from } = state.selection;
            if ($from.depth >= 1 && $from.parent.isTextblock && $from.parent.textContent.trim().length > 0) {
              const afterPos = $from.after(1);
              dispatch(state.tr.insert(afterPos, hr));
            } else {
              dispatch(state.tr.replaceSelectionWith(hr));
            }
            break;
          }
          case 'createLink':
            if (val) {
              toggleMark(marks.link, { href: val })(state, dispatch);
            }
            break;
          case 'removeFormat': {
            let tr = state.tr;
            if (state.selection.empty) {
              tr = tr.setStoredMarks([]);
            } else {
              Object.values(marks).forEach((m) => {
                tr = tr.removeMark(state.selection.from, state.selection.to, m);
              });
            }
            dispatch(tr);
            break;
          }
          case 'indent':
            if (!sinkListItem(nodes.list_item)(state, dispatch)) {
              const $from = state.selection.$from;
              if ($from.parent.type.name === 'heading') {
                const lvl = Math.min(6, Number($from.parent.attrs.level || 1) + 1);
                setBlockType(nodes.heading, { level: lvl })(state, dispatch);
              }
            }
            break;
          case 'outdent':
            if (!liftListItem(nodes.list_item)(state, dispatch)) {
              const $from = state.selection.$from;
              if ($from.parent.type.name === 'heading') {
                const lvl = Math.max(1, Number($from.parent.attrs.level || 1) - 1);
                setBlockType(nodes.heading, { level: lvl })(state, dispatch);
              }
            }
            break;
          default:
            break;
        }
      },
      applyParagraphProps: (props: Partial<ParagraphPrecisionProps> | 'reset') => {
        const view = viewRef.current;
        if (!view) return;
        applyParagraphPrecisionProps(view.state, view.dispatch, props);
      },
      setActiveBlockSemanticRole: (role: SemanticBlockRole | null) => {
        const view = viewRef.current;
        if (!view) return;
        const { state, dispatch } = view;
        const { $from } = state.selection;
        if ($from.depth < 1) return;
        let targetDepth = $from.depth;
        while (targetDepth >= 1) {
          const n = $from.node(targetDepth);
          if (
            n.type.name === 'heading' ||
            n.type.name === 'paragraph' ||
            n.type.name === 'blockquote' ||
            n.type.name === 'list_item'
          ) {
            if (role !== null) {
              const isHeading = n.type.name === 'heading';
              const matchesNode = isHeading
                ? isSectionSemanticRole(role)
                : !isSectionSemanticRole(role);
              if (!matchesNode) return;
            }
            // If clearing or updating a paragraph inside a tagged list_item/blockquote, clear outer tag too
            let tr = state.tr;
            if (n.type.name === 'paragraph' && targetDepth > 1) {
              const outer = $from.node(targetDepth - 1);
              if (
                (outer.type.name === 'list_item' || outer.type.name === 'blockquote') &&
                outer.attrs?.semanticRole
              ) {
                const outerPos = $from.before(targetDepth - 1);
                tr = tr.setNodeMarkup(outerPos, undefined, {
                  ...outer.attrs,
                  semanticRole: null,
                });
              }
            }
            const pos = $from.before(targetDepth);
            tr = tr.setNodeMarkup(pos, undefined, {
              ...n.attrs,
              semanticRole: role,
            });
            dispatch(tr);
            view.focus();
            return;
          }
          targetDepth -= 1;
        }
      },
      scrollToTaggedRole: (role: SemanticBlockRole, occurrenceIndex = 0) => {
        const view = viewRef.current;
        if (!view) return;
        const matches = Array.from(
          view.dom.querySelectorAll(`[data-semantic-role="${role}"]`)
        ) as HTMLElement[];
        const target = matches[occurrenceIndex] || matches[0];
        if (!target) return;
        try {
          const domPos = view.posAtDOM(target, 0);
          const resolvedPos = Math.min(view.state.doc.content.size, Math.max(0, domPos));
          const sel = TextSelection.near(view.state.doc.resolve(resolvedPos));
          view.dispatch(view.state.tr.setSelection(sel));
        } catch {
          // fallback to visual scroll even if position lookup fails
        }
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('outline-flash');
        window.setTimeout(() => target.classList.remove('outline-flash'), 900);
        view.focus();
      },
      copyFormatting: (): FormatPainterSnapshot | null => {
        const view = viewRef.current;
        if (!view) return null;
        const { state } = view;
        const { from, to, empty, $from } = state.selection;
        let rawMarks = empty ? state.storedMarks || $from.marks() : $from.marks();

        if (!empty) {
          let found = false;
          state.doc.nodesBetween(from, to, (node) => {
            if (found) return false;
            if (node.isText && node.text && node.text.length > 0) {
              rawMarks = node.marks;
              found = true;
              return false;
            }
            return true;
          });
        }

        const parent = $from.parent;
        const blockAttrs =
          parent.type.name === 'paragraph' || parent.type.name === 'heading'
            ? captureBlockAttrsSnapshot(parent.attrs as Record<string, unknown>)
            : {};

        return {
          marks: captureMarkSnapshotsFromRawMarks(rawMarks),
          blockAttrs,
        };
      },
      applyFormatting: (snapshot: FormatPainterSnapshot): boolean => {
        const view = viewRef.current;
        if (!view) return false;
        const { state, dispatch } = view;
        const { from, to, empty, $from, $to } = state.selection;
        const schemaMarks = scriptoriumSchema.marks;

        const targetMarks = snapshot.marks
          .map((snap) => {
            const mt = schemaMarks[snap.name];
            if (!mt) return null;
            return snap.attrs ? mt.create(snap.attrs) : mt.create();
          })
          .filter((m): m is NonNullable<typeof m> => Boolean(m));

        let markFrom = from;
        let markTo = to;
        let usedWordBounds = false;

        if (empty && ($from.parent.type.name === 'paragraph' || $from.parent.type.name === 'heading')) {
          const parentText = $from.parent.textContent;
          const relOffset = $from.parentOffset;
          const bounds = findWordBoundsAtOffset(parentText, relOffset);
          if (bounds) {
            const blockStart = $from.start();
            markFrom = blockStart + bounds.start;
            markTo = blockStart + bounds.end;
            usedWordBounds = markTo > markFrom;
          }
        }

        let tr = state.tr;
        let changed = false;

        if (markTo > markFrom) {
          for (const markName of FORMAT_PAINTER_MARK_NAMES) {
            const mt = schemaMarks[markName];
            if (mt) {
              tr = tr.removeMark(markFrom, markTo, mt);
            }
          }
          for (const mark of targetMarks) {
            tr = tr.addMark(markFrom, markTo, mark);
          }
          changed = true;
        } else if (empty) {
          const current = state.storedMarks || $from.marks();
          const preservedLinks = current.filter((m) => m.type.name === 'link');
          tr = tr.setStoredMarks([...preservedLinks, ...targetMarks]);
          changed = true;
        }

        const crossesMultipleBlocks = !$from.sameParent($to);
        const selectionCoversFullBlock =
          !empty &&
          !crossesMultipleBlocks &&
          $from.parentOffset === 0 &&
          $to.parentOffset >= $from.parent.content.size;

        const shouldApplyBlock =
          Object.keys(snapshot.blockAttrs).length > 0 &&
          shouldApplyBlockAttrs({
            isCollapsed: empty,
            selectionCoversFullBlock,
            crossesMultipleBlocks,
          });

        if (shouldApplyBlock) {
          const blockPositions: Array<{ pos: number; node: typeof $from.parent }> = [];
          const rangeFrom = empty ? $from.pos : from;
          const rangeTo = empty ? $from.pos : to;
          tr.doc.nodesBetween(rangeFrom, rangeTo, (node, pos) => {
            if (node.type.name === 'paragraph' || node.type.name === 'heading') {
              blockPositions.push({ pos, node });
              return false;
            }
            return true;
          });
          if (blockPositions.length === 0 && empty && ($from.parent.type.name === 'paragraph' || $from.parent.type.name === 'heading')) {
            blockPositions.push({ pos: $from.before(), node: $from.parent });
          }

          for (const { pos, node } of blockPositions) {
            tr = tr.setNodeMarkup(pos, undefined, {
              ...node.attrs,
              ...snapshot.blockAttrs,
            });
            changed = true;
          }
        }

        if (changed) {
          if (usedWordBounds && empty) {
            tr = tr.setSelection(TextSelection.create(tr.doc, $from.pos));
          }
          dispatch(tr);
          view.focus();
        }
        return changed;
      },
      insertHtml: (html: string) => {
        const view = viewRef.current;
        if (!view) return;
        const fragDoc = parseHtmlToPmDoc(html);
        const { state, dispatch } = view;
        const firstChild = fragDoc.firstChild;
        const isOnlyImagePara =
          fragDoc.childCount === 1 &&
          firstChild?.type.name === 'paragraph' &&
          firstChild.childCount === 1 &&
          firstChild.firstChild?.type.name === 'image';
        // If single paragraph and inline insertion requested (except standalone image block), unwrap inline content
        if (!isOnlyImagePara && fragDoc.childCount === 1 && firstChild?.type.name === 'paragraph') {
          dispatch(state.tr.replaceSelectionWith(firstChild.content as any, false));
        } else {
          let tr = state.tr.replaceSelectionWith(fragDoc.content as any, false);
          if (isOnlyImagePara && tr.selection.$to.pos >= tr.doc.content.size - 1) {
            const emptyPara = scriptoriumSchema.nodes.paragraph.create();
            const insertAt = tr.doc.content.size;
            tr = tr.insert(insertAt, emptyPara);
            tr = tr.setSelection(TextSelection.create(tr.doc, insertAt + 1));
          }
          dispatch(tr);
        }
        view.focus();
      },
      appendHtml: (html: string) => {
        const view = viewRef.current;
        if (!view) return;
        const fragDoc = parseHtmlToPmDoc(html);
        const { state, dispatch } = view;
        const endPos = state.doc.content.size;
        const tr = state.tr.insert(endPos, fragDoc.content).scrollIntoView();
        dispatch(tr);
        view.focus();
      },
      insertPlainText: (text: string) => {
        const view = viewRef.current;
        if (!view || !text) return;
        view.dispatch(view.state.tr.insertText(text).scrollIntoView());
        view.focus();
      },
      getSelectedText: () => {
        const view = viewRef.current;
        if (!view) return '';
        const { from, to, empty } = view.state.selection;
        if (empty) return '';
        return view.state.doc.textBetween(from, to, '\n');
      },
      deleteSelection: () => {
        const view = viewRef.current;
        if (!view || view.state.selection.empty) return false;
        view.dispatch(view.state.tr.deleteSelection().scrollIntoView());
        view.focus();
        return true;
      },
      insertCitation: ({ ref: cslRef, style, mode, locator, numericIndex, replaceRange }) => {
        const view = viewRef.current;
        if (!view) return;
        const normalizedLoc = normalizeCitationLocator(locator);
        const displayText = formatInlineCitation(cslRef, {
          style,
          mode,
          locator: normalizedLoc || undefined,
          numericIndex: numericIndex ?? 1,
        });
        const node = scriptoriumSchema.nodes.citation.create({
          citeKey: cslRef.citeKey,
          mode,
          locator: normalizedLoc,
          displayText,
        });
        if (
          replaceRange &&
          replaceRange.from >= 0 &&
          replaceRange.to <= view.state.doc.content.size &&
          replaceRange.from <= replaceRange.to
        ) {
          const tr = view.state.tr.replaceWith(replaceRange.from, replaceRange.to, node);
          view.dispatch(tr);
        } else {
          const tr = view.state.tr.replaceSelectionWith(node);
          view.dispatch(tr);
        }
        setMentionState(null);
        setMentionLocator('');
        view.focus();
      },
      renameCitationKey: (oldKey: string, newKey: string) => {
        const view = viewRef.current;
        if (!view || !oldKey || !newKey || oldKey === newKey) return 0;
        const targets: Array<{ pos: number; attrs: Record<string, any> }> = [];
        const keysInDoc: string[] = [];
        view.state.doc.descendants((node, pos) => {
          if (node.type.name === 'citation') {
            const k = String(node.attrs.citeKey || '');
            const effectiveKey = k === oldKey ? newKey : k;
            keysInDoc.push(effectiveKey);
            if (k === oldKey) {
              targets.push({ pos, attrs: node.attrs });
            }
            return false;
          }
          return true;
        });
        if (targets.length === 0) return 0;
        const orderMap = computeCitationOrderIndexMap(keysInDoc);
        let tr = view.state.tr;
        for (const item of targets) {
          const mode = item.attrs.mode === 'narrative' ? 'narrative' : 'parenthetical';
          const locator = String(item.attrs.locator || '');
          const displayText = formatCitationChipDisplay({
            citeKey: newKey,
            mode,
            locator,
            citations: latestCallbacks.current.citations,
            style: latestCallbacks.current.citationStyle,
            numericIndex: orderMap.get(newKey) ?? 1,
          });
          tr = tr.setNodeMarkup(item.pos, undefined, {
            ...item.attrs,
            citeKey: newKey,
            displayText,
          });
        }
        view.dispatch(tr);
        return targets.length;
      },
      insertFootnote: (note: string) => {
        const view = viewRef.current;
        if (!view) return;
        let count = 1;
        view.state.doc.descendants((n) => {
          if (n.type.name === 'footnote') count++;
          return true;
        });
        const node = scriptoriumSchema.nodes.footnote.create({ note, index: count });
        view.dispatch(view.state.tr.replaceSelectionWith(node));
        view.focus();
      },
      upsertEquation: (spec: EquationSpec, svgDataUrl: string, editPos?: number | null) => {
        const view = viewRef.current;
        if (!view) return;
        const nodeType = spec.displayMode
          ? scriptoriumSchema.nodes.equation_block
          : scriptoriumSchema.nodes.equation_inline;
        const hasTexts = !!(spec.customTexts && spec.customTexts.length > 0);
        const hasArrows = !!(spec.customArrows && spec.customArrows.length > 0);
        const annotationsJson =
          hasTexts || hasArrows
            ? JSON.stringify({
                ...(hasTexts ? { customTexts: spec.customTexts } : {}),
                ...(hasArrows ? { customArrows: spec.customArrows } : {}),
              })
            : '';
        const node = nodeType.create(
          spec.displayMode
            ? {
                latex: spec.latex,
                label: spec.label,
                svgDataUrl,
                fractionSize: spec.fractionSize || '',
                annotationsJson,
              }
            : {
                latex: spec.latex,
                svgDataUrl,
                fractionSize: spec.fractionSize || '',
                annotationsJson,
              }
        );
        if (typeof editPos === 'number' && editPos >= 0) {
          const existing = view.state.doc.nodeAt(editPos);
          if (existing && (existing.type.name === 'equation_block' || existing.type.name === 'equation_inline')) {
            view.dispatch(view.state.tr.replaceWith(editPos, editPos + existing.nodeSize, node));
            view.focus();
            return;
          }
        }
        if (spec.displayMode) {
          const { $from } = view.state.selection;
          if ($from.depth >= 1 && $from.parent.isTextblock && $from.parent.textContent.trim().length > 0) {
            const afterPos = $from.after(1);
            view.dispatch(view.state.tr.insert(afterPos, node));
            view.focus();
            return;
          }
        }
        view.dispatch(view.state.tr.replaceSelectionWith(node));
        view.focus();
      },
      upsertChartFigure: (spec: ChartBuilderSpec, svgDataUrl: string, editPos?: number | null) => {
        const view = viewRef.current;
        if (!view) return;
        const figId = spec.figureId || `fig-${Date.now().toString(36)}`;
        const enrichedSpec = { ...spec, figureId: figId };
        const node = scriptoriumSchema.nodes.chart_figure.create({
          figureId: figId,
          specJson: JSON.stringify(enrichedSpec),
          caption: spec.caption || spec.title || pick('Figura', 'Figure'),
          sourceNote: spec.sourceNote || pick('Elaboração própria', "Author's own elaboration"),
          svgDataUrl,
        });
        if (typeof editPos === 'number' && editPos >= 0) {
          const existing = view.state.doc.nodeAt(editPos);
          if (existing && existing.type.name === 'chart_figure') {
            view.dispatch(view.state.tr.replaceWith(editPos, editPos + existing.nodeSize, node));
            view.focus();
            return;
          }
        }
        const { $from } = view.state.selection;
        if ($from.depth >= 1 && $from.parent.isTextblock && $from.parent.textContent.trim().length > 0) {
          const afterPos = $from.after(1);
          view.dispatch(view.state.tr.insert(afterPos, node));
          view.focus();
          return;
        }
        view.dispatch(view.state.tr.replaceSelectionWith(node));
        view.focus();
      },
      insertCrossRef: ({ targetType, targetId, displayText }) => {
        const view = viewRef.current;
        if (!view) return;
        const node = scriptoriumSchema.nodes.cross_ref.create({
          targetType,
          targetId,
          displayText,
        });
        view.dispatch(view.state.tr.replaceSelectionWith(node).insertText(' '));
        view.focus();
      },
      getCurrentTableCaption: () => {
        const view = viewRef.current;
        if (!view) return null;
        const { $from } = view.state.selection;
        for (let d = $from.depth; d >= 0; d--) {
          const n = $from.node(d);
          if (n.type.name === 'table') {
            return String(n.attrs.caption || '');
          }
        }
        return null;
      },
      setCurrentTableCaption: (caption: string) => {
        const view = viewRef.current;
        if (!view) return false;
        const { $from } = view.state.selection;
        for (let d = $from.depth; d >= 0; d--) {
          const n = $from.node(d);
          if (n.type.name === 'table') {
            const pos = $from.before(d);
            let tblOrder = 0;
            view.state.doc.descendants((node, p) => {
              if (node.type.name === 'table') {
                tblOrder++;
                if (p === pos) return false;
              }
              return true;
            });
            const fallbackId = `tbl-${tblOrder || 1}`;
            let hasFallbackRef = false;
            view.state.doc.descendants((node) => {
              if (
                node.type.name === 'cross_ref' &&
                node.attrs.targetType === 'table' &&
                node.attrs.targetId === fallbackId
              ) {
                hasFallbackRef = true;
                return false;
              }
              return true;
            });
            const tableId =
              n.attrs.tableId || (hasFallbackRef ? fallbackId : `tbl-${Date.now().toString(36)}`);
            const cleanCaption = caption
              .replace(/^tabela\s+\d+\s*[—–:-]\s*/i, '')
              .trim();
            view.dispatch(
              view.state.tr.setNodeMarkup(pos, undefined, {
                ...n.attrs,
                tableId,
                caption: cleanCaption,
              })
            );
            view.focus();
            return true;
          }
        }
        return false;
      },
      syncCrossRefs: () => {
        const view = viewRef.current;
        if (!view) return 0;
        const figMap = new Map<string, number>();
        const tblMap = new Map<string, number>();
        let figCount = 0;
        let tblCount = 0;
        view.state.doc.descendants((node) => {
          if (node.type.name === 'chart_figure') {
            figCount++;
            let id = node.attrs.figureId || '';
            if (!id && node.attrs.specJson) {
              try {
                const parsed = JSON.parse(node.attrs.specJson) as { figureId?: string };
                if (parsed.figureId) id = parsed.figureId;
              } catch {
                // ignore
              }
            }
            if (id) figMap.set(id, figCount);
            figMap.set(`fig-${figCount}`, figCount);
            return false;
          }
          if (node.type.name === 'table') {
            tblCount++;
            const id = node.attrs.tableId || '';
            if (id) tblMap.set(id, tblCount);
            tblMap.set(`tbl-${tblCount}`, tblCount);
            return false;
          }
          return true;
        });

        let tr = view.state.tr;
        let updated = 0;
        view.state.doc.descendants((node, pos) => {
          if (node.type.name === 'cross_ref') {
            const tType = node.attrs.targetType === 'table' ? 'table' : 'figure';
            const tId = node.attrs.targetId || '';
            const idx = tType === 'table' ? tblMap.get(tId) : figMap.get(tId);
            const kindLabel =
              tType === 'table' ? pick('Tabela', 'Table') : pick('Figura', 'Figure');
            const nextLabel = idx ? `${kindLabel} ${idx}` : `${kindLabel} (${tId || '?'})`;
            if (node.attrs.displayText !== nextLabel) {
              tr = tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                displayText: nextLabel,
              });
              updated++;
            }
            return false;
          }
          return true;
        });
        if (updated > 0) {
          view.dispatch(tr);
        }
        return updated;
      },
      insertPageBreak: () => {
        const view = viewRef.current;
        if (!view) return;
        const node = scriptoriumSchema.nodes.page_break.create();
        const { $from } = view.state.selection;
        if ($from.depth >= 1 && $from.parent.isTextblock && $from.parent.textContent.trim().length > 0) {
          const afterPos = $from.after(1);
          view.dispatch(view.state.tr.insert(afterPos, node));
          view.focus();
          return;
        }
        view.dispatch(view.state.tr.replaceSelectionWith(node));
        view.focus();
      },
      replaceText: (query: string, replacement: string, all = true) => {
        const view = viewRef.current;
        if (!view || !query) return 0;
        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rx = new RegExp(escaped, all ? 'gi' : 'i');
        const ranges: { from: number; to: number; rep: string }[] = [];
        view.state.doc.descendants((node, pos) => {
          if (!node.isText || !node.text) return true;
          if (all) {
            let m: RegExpExecArray | null;
            const localRx = new RegExp(escaped, 'gi');
            while ((m = localRx.exec(node.text)) !== null) {
              ranges.push({
                from: pos + m.index,
                to: pos + m.index + m[0].length,
                rep: replacement,
              });
            }
          } else if (ranges.length === 0) {
            const m = rx.exec(node.text);
            if (m) {
              ranges.push({
                from: pos + m.index,
                to: pos + m.index + m[0].length,
                rep: replacement,
              });
            }
          }
          return true;
        });
        if (ranges.length === 0) return 0;
        const tr = view.state.tr;
        for (let i = ranges.length - 1; i >= 0; i--) {
          tr.insertText(ranges[i].rep, ranges[i].from, ranges[i].to);
        }
        view.dispatch(tr);
        return ranges.length;
      },
      scrollToBlockIndex: (index: number) => {
        const view = viewRef.current;
        if (!view) return;
        const child = view.dom.children[index] as HTMLElement | undefined;
        if (child) {
          child.scrollIntoView({ behavior: 'smooth', block: 'center' });
          child.classList.add('outline-flash');
          window.setTimeout(() => child.classList.remove('outline-flash'), 900);
        }
      },
      focusBlockIndex: (index: number) => {
        const view = viewRef.current;
        if (!view) return;
        let targetPos = -1;
        let curIdx = 0;
        view.state.doc.forEach((node, offset) => {
          if (curIdx === index) {
            targetPos = Math.min(view.state.doc.content.size, offset + (node.isAtom ? 0 : 1));
          }
          curIdx++;
        });
        if (targetPos >= 0) {
          const sel = TextSelection.near(view.state.doc.resolve(targetPos));
          view.dispatch(view.state.tr.setSelection(sel));
          view.focus();
        }
        const child = view.dom.children[index] as HTMLElement | undefined;
        if (child) {
          const scrollParent = view.dom.closest('.overflow-y-auto') as HTMLElement | null;
          if (scrollParent) {
            scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            child.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          child.classList.add('outline-flash');
          window.setTimeout(() => child.classList.remove('outline-flash'), 900);
        }
      },
      moveOutlineSection: (index, dir) =>
        applyDomMutatedDoc((c) => moveSectionDOM(c, index, dir)),
      moveOutlineBlock: (index, dir) =>
        applyDomMutatedDoc((c) => moveBlockDOM(c, index, dir)),
      changeOutlineHeadingLevel: (index, delta) =>
        applyDomMutatedDoc((c) => changeHeadingLevelDOM(c, index, delta)),
      removeOutlineNode: (index, includeChildren) =>
        applyDomMutatedDoc((c) => removeNodeFromDOM(c, index, includeChildren)),
      insertOutlineItem: (selectedIndex, kind, text, primaryHeadingLevel = 1) =>
        applyDomMutatedDoc((c) => !!insertNodeFromPlanDOM(c, selectedIndex, kind, text, primaryHeadingLevel)),
      normalizeHeadingNumbering: () => {
        const view = viewRef.current;
        if (!view) return 0;
        const blocks: { pos: number; node: any }[] = [];
        const descriptors: { tagName: string; text: string; isPageBreak: boolean }[] = [];
        view.state.doc.forEach((node, offset) => {
          const isH = node.type.name === 'heading';
          const lvl = isH ? Number(node.attrs.level || 1) : 1;
          blocks.push({ pos: offset, node });
          descriptors.push({
            tagName: isH ? `H${lvl}` : node.type.name.toUpperCase(),
            text: node.textContent.trim(),
            isPageBreak: node.type.name === 'page_break',
          });
        });
        const plan = analyzeDocumentSectionStructure(descriptors);
        const deletions: { from: number; to: number }[] = [];
        blocks.forEach((blk, idx) => {
          if (blk.node.type.name !== 'heading') return;
          if (idx === plan.documentTitleBlockIndex) return;
          const prefixLen = getManualSectionPrefixLength(blk.node.textContent);
          if (prefixLen <= 0) return;
          const pmRange = resolveHeadingTextRangeInPm(blk.node, blk.pos + 1, 0, prefixLen);
          if (pmRange) {
            deletions.push(pmRange);
          }
        });
        if (deletions.length === 0) return 0;
        let tr = view.state.tr;
        for (let i = deletions.length - 1; i >= 0; i -= 1) {
          tr = tr.delete(deletions[i].from, deletions[i].to);
        }
        view.dispatch(tr);
        return deletions.length;
      },
    }));

    const matchingCitations = mentionState
      ? filterCitationMentions(citations, mentionState.query, 8)
      : [];

    const safeMentionIndex =
      matchingCitations.length > 0
        ? Math.min(mentionActiveIndex, matchingCitations.length - 1)
        : 0;

    const computeDocNumericIndex = (citeKey: string): number => {
      const view = viewRef.current;
      if (!view) return 1;
      const orderedKeys: string[] = [];
      view.state.doc.descendants((node) => {
        if (node.type.name === 'citation') {
          orderedKeys.push(String(node.attrs.citeKey || ''));
          return false;
        }
        return true;
      });
      return computeCitationOrderIndexMap(orderedKeys).get(citeKey) ?? orderedKeys.length + 1;
    };

    const pickMentionCitation = (
      refItem: CslReference,
      mode: 'parenthetical' | 'narrative' = 'parenthetical'
    ) => {
      const view = viewRef.current;
      if (!view || !mentionState) return;
      const numericIndex = computeDocNumericIndex(refItem.citeKey);
      const normalizedLoc = normalizeCitationLocator(mentionLocator);
      const displayText = formatInlineCitation(refItem, {
        style: citationStyle,
        mode,
        locator: normalizedLoc || undefined,
        numericIndex,
      });
      const node = scriptoriumSchema.nodes.citation.create({
        citeKey: refItem.citeKey,
        mode,
        locator: normalizedLoc,
        displayText,
      });
      const tr = view.state.tr.replaceWith(mentionState.from, mentionState.to, node);
      view.dispatch(tr);
      setMentionState(null);
      setMentionLocator('');
      view.focus();
    };

    const dismissMentionPopover = () => {
      if (mentionState) {
        dismissedMentionKeyRef.current = `${mentionState.from}:${mentionState.query}`;
      }
      setMentionState(null);
      setMentionLocator('');
    };

    const openCitationManagerFromMention = () => {
      const current = mentionState;
      setMentionState(null);
      setMentionLocator('');
      if (current) {
        dismissedMentionKeyRef.current = `${current.from}:${current.query}`;
      }
      latestCallbacks.current.onOpenCitationModal?.(
        current
          ? {
              query: current.query,
              replaceRange: { from: current.from, to: current.to },
            }
          : undefined
      );
    };

    mentionKeyboardRef.current = {
      active: Boolean(mentionState),
      matches: matchingCitations,
      activeIndex: safeMentionIndex,
      onSelect: (r) => pickMentionCitation(r, 'parenthetical'),
      onDismiss: dismissMentionPopover,
    };

    void NodeSelection;

    return (
      <div className="relative">
        <div
          ref={mountRef}
          onContextMenu={onContextMenu}
          className={`pm-editor-host ${formatPainterMode !== 'off' ? 'pm-format-painter-active' : ''} ${className}`}
        />
        {mentionState && (
          <div
            role="listbox"
            aria-label={pick('Sugestões de citação rápida', 'Quick citation suggestions')}
            className="fixed z-50 w-84 max-w-[calc(100vw-2rem)] rounded-lg border shadow-xl overflow-hidden text-sm"
            style={{
              top: mentionState.top,
              left: mentionState.left,
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-ink)',
            }}
          >
            <div
              className="px-2.5 py-1.5 border-b font-semibold text-[14px] uppercase tracking-wide flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-subtle)',
              }}
            >
              <span className="truncate">
                {pick('Inserir citação', 'Insert citation')}{' '}
                {mentionState.query ? `(@${mentionState.query})` : '(@)'}
              </span>
              <span className="text-[13px] font-normal normal-case opacity-80 shrink-0">
                ↑↓ · Enter · Esc
              </span>
            </div>

            <div
              className="px-2.5 py-1.5 border-b space-y-1"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {mentionState.inDirectQuote && (
                <div
                  className="text-[13.5px] font-medium px-1.5 py-0.5 rounded border"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--accent-ink) 8%, transparent)',
                    borderColor: 'color-mix(in srgb, var(--accent-ink) 28%, transparent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  {pick(
                    'Citação direta detetada — indique a(s) página(s)',
                    'Direct quote detected — add page number(s)'
                  )}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="mention-locator-input"
                  className="text-[13.5px] font-medium text-[var(--text-subtle)] shrink-0"
                >
                  {pick('Pág(s).:', 'Page(s):')}
                </label>
                <input
                  id="mention-locator-input"
                  type="text"
                  value={mentionLocator}
                  onChange={(e) => setMentionLocator(e.target.value)}
                  onMouseDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      dismissMentionPopover();
                      viewRef.current?.focus();
                    } else if (e.key === 'Enter' && matchingCitations.length > 0) {
                      e.preventDefault();
                      const chosen = matchingCitations[safeMentionIndex] || matchingCitations[0];
                      if (chosen) pickMentionCitation(chosen, 'parenthetical');
                    } else if (e.key === 'ArrowDown' && matchingCitations.length > 0) {
                      e.preventDefault();
                      setMentionActiveIndex((prev) => (prev + 1) % matchingCitations.length);
                    } else if (e.key === 'ArrowUp' && matchingCitations.length > 0) {
                      e.preventDefault();
                      setMentionActiveIndex(
                        (prev) => (prev - 1 + matchingCitations.length) % matchingCitations.length
                      );
                    }
                  }}
                  placeholder={pick('ex.: 42, 42–45, cap. 3', 'e.g. 42, 42–45, ch. 3')}
                  className="flex-1 min-w-0 px-2 py-1 rounded border text-[14px] outline-none focus:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
              </div>
            </div>

            {matchingCitations.length > 0 ? (
              <div className="max-h-56 overflow-y-auto">
                {matchingCitations.map((c, idx) => {
                  const isHighlighted = idx === safeMentionIndex;
                  const authorLabel =
                    c.authors[0]?.family || c.authors[0]?.literal || pick('Autor', 'Author');
                  const normLoc = normalizeCitationLocator(mentionLocator) || undefined;
                  const docIdx = computeDocNumericIndex(c.citeKey);
                  const parentheticalPreview = formatInlineCitation(c, {
                    style: citationStyle,
                    mode: 'parenthetical',
                    locator: normLoc,
                    numericIndex: docIdx,
                  });
                  const narrativePreview = formatInlineCitation(c, {
                    style: citationStyle,
                    mode: 'narrative',
                    locator: normLoc,
                    numericIndex: docIdx,
                  });
                  return (
                    <div
                      key={c.id}
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setMentionActiveIndex(idx)}
                      className="flex items-center justify-between gap-2 px-3 py-2 border-b last:border-b-0 transition-colors"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: isHighlighted ? 'var(--bg-elevated)' : 'transparent',
                      }}
                    >
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickMentionCitation(c, 'parenthetical');
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="font-medium text-[var(--accent-ink)] truncate">
                          {parentheticalPreview} · @{c.citeKey}
                        </div>
                        <div className="truncate text-[14px] text-[var(--text-muted)]">
                          {authorLabel} ({c.issuedYear || 's.d.'}) — {c.title}
                        </div>
                      </button>
                      <button
                        type="button"
                        title={pick(
                          `Inserir em formato narrativo: ${narrativePreview}`,
                          `Insert narrative format: ${narrativePreview}`
                        )}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickMentionCitation(c, 'narrative');
                        }}
                        className="px-1.5 py-0.5 rounded border text-[13px] font-medium shrink-0 cursor-pointer hover:border-[var(--accent-ink)] hover:text-[var(--accent-ink)]"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-subtle)',
                        }}
                      >
                        {narrativePreview}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-3 py-2.5 text-[14.5px] text-[var(--text-muted)]">
                {citations.length === 0
                  ? pick(
                      'Nenhuma referência na biblioteca deste projeto.',
                      'No references in this project library yet.'
                    )
                  : pick(
                      `Nenhuma referência encontrada para "@${mentionState.query}".`,
                      `No reference found matching "@${mentionState.query}".`
                    )}
              </div>
            )}

            {onOpenCitationModal && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  openCitationManagerFromMention();
                }}
                className="w-full text-left px-3 py-2 border-t text-[14.5px] font-medium text-[var(--accent-ink)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                +{' '}
                {pick(
                  'Abrir gestor de citações / adicionar referência…',
                  'Open citation manager / add reference…'
                )}
              </button>
            )}
          </div>
        )}
        {activeCitationChip && (
          <CitationChipPopover
            target={activeCitationChip}
            citations={citations}
            citationStyle={citationStyle}
            onApply={({ pos, mode, locator }) => {
              const view = viewRef.current;
              if (!view) return;
              const node = view.state.doc.nodeAt(pos);
              if (!node || node.type.name !== 'citation') {
                setActiveCitationChip(null);
                return;
              }
              const normalizedLoc = normalizeCitationLocator(locator);
              const citeKey = String(node.attrs.citeKey || '');
              const numericIndex = computeDocNumericIndex(citeKey);
              const nextDisplay = formatCitationChipDisplay({
                citeKey,
                mode,
                locator: normalizedLoc,
                citations,
                style: citationStyle,
                numericIndex,
              });
              view.dispatch(
                view.state.tr.setNodeMarkup(pos, undefined, {
                  ...node.attrs,
                  mode,
                  locator: normalizedLoc,
                  displayText: nextDisplay,
                })
              );
              setActiveCitationChip(null);
              view.focus();
            }}
            onRemove={(pos) => {
              const view = viewRef.current;
              if (!view) return;
              const node = view.state.doc.nodeAt(pos);
              if (node && node.type.name === 'citation') {
                view.dispatch(view.state.tr.delete(pos, pos + node.nodeSize));
              }
              setActiveCitationChip(null);
              view.focus();
            }}
            onEditReference={(refItem) => {
              latestCallbacks.current.onEditCitationRef?.(refItem);
            }}
            onClose={() => setActiveCitationChip(null)}
          />
        )}
      </div>
    );
  }
);

ProseMirrorEditor.displayName = 'ProseMirrorEditor';
