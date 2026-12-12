import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Columns,
  Copy,
  CornerUpRight,
  Eye,
  Minus,
  MoveUpRight,
  Plus,
  Rows,
  Sigma,
  SquareDashed,
  X,
} from 'lucide-react';
import type {
  ChartCustomTextItem,
  CustomArrowItem,
  EquationFractionSize,
  EquationSpec,
} from '../types/editor';
import {
  cloneAstRow,
  deleteSelectedRange,
  exitCurrentStructure,
  extractPrecedingCommandHint,
  findNextEmptySlotCursor,
  findSymbolByCommand,
  getActiveMatrixContext,
  getCursorBreadcrumb,
  getRowAtPath,
  handleKeyBackspace,
  handleTypedCharacter,
  insertNodesAtCursor,
  insertStructureAtCursor,
  KNOWN_FUNCTIONS,
  MATH_SYMBOLS,
  moveCursorLeft,
  moveCursorRight,
  moveCursorTab,
  moveCursorVertical,
  mutateActiveMatrix,
  nextMathId,
  parseLatexToAst,
  resolveBackslashCommand,
  serializeAstToLatex,
  type AstCursor,
  type AstSelection,
  type MathRow,
  type MatrixEnvKind,
  type StructureInsertSpec,
  type SymbolDef,
} from '../utils/mathAst';
import { extractCustomTextOverlayPositions } from '../utils/chartSvg';
import {
  extractCustomArrowOverlayPositions,
  resolveCustomArrowOverlayAppearance,
  resolveCustomTextOverlayAppearance,
} from '../utils/customAnnotations';
import { checkLatexOmmlSupport } from '../utils/mathOmml';
import { exportSvgToPngDownload, renderAnnotatedEquationSvg } from '../utils/mathSvg';
import { ExportActionButtons } from './chart/ExportActionButtons';
import { TextsAndArrowsSection } from './chart/TextsAndArrowsSection';
import { EquationRibbon } from './equation/EquationRibbon';
import { MathAstRenderer } from './equation/MathAstRenderer';
import { useUiLocale } from '../contexts/UiLocaleContext';

interface EquationModalProps {
  open: boolean;
  initialSpec: EquationSpec | null;
  defaultFractionSize?: EquationFractionSize;
  onClose: () => void;
  onInsert: (spec: EquationSpec, svgDataUrl: string) => void;
}

interface HistorySnapshot {
  ast: MathRow;
  cursor: AstCursor;
}

const DEFAULT_EQUATION_LATEX = '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i';

const STRUCTURE_AUTOCOMPLETE = [
  { cmd: '\\frac', pt: 'a/b Fração', en: 'a/b Fraction' },
  { cmd: '\\sqrt', pt: '√x Raiz quadrada', en: '√x Square root' },
  { cmd: '\\nroot', pt: 'ⁿ√x Raiz de índice n', en: 'ⁿ√x n-th root' },
  { cmd: '\\sum', pt: '∑ Somatório', en: '∑ Summation' },
  { cmd: '\\int', pt: '∫ Integral', en: '∫ Integral' },
  { cmd: '\\iint', pt: '∬ Integral dupla', en: '∬ Double integral' },
  { cmd: '\\iiint', pt: '∭ Integral tripla', en: '∭ Triple integral' },
  { cmd: '\\prod', pt: '∏ Produtório', en: '∏ Product' },
  { cmd: '\\lim', pt: 'lim Limite', en: 'lim Limit' },
  { cmd: '\\matrix', pt: '[M] Matriz 2×2', en: '[M] 2×2 Matrix' },
  { cmd: '\\cases', pt: '{ Sistema de equações', en: '{ System of equations' },
  { cmd: '\\sistema', pt: '{ Sistema (caderno)', en: '{ System (notebook)' },
  { cmd: '\\aligned', pt: 'Alinhamento multi-linha', en: 'Multi-line alignment' },
  { cmd: '\\quad', pt: '⇥ Espaço largo (\\quad)', en: '⇥ Wide space (\\quad)' },
  { cmd: '\\qquad', pt: '⇥⇥ Espaço duplo (\\qquad)', en: '⇥⇥ Double space (\\qquad)' },
  { cmd: '\\vec', pt: 'v⃗ Vetor', en: 'v⃗ Vector' },
  { cmd: '\\hat', pt: 'x̂ Chapéu', en: 'x̂ Hat' },
  { cmd: '\\bar', pt: 'x̄ Barra / Média', en: 'x̄ Bar / Mean' },
  { cmd: '\\mathbf', pt: 'v Negrito (Vetor)', en: 'v Bold (Vector)' },
  { cmd: '\\binom', pt: 'Binómio (n k)', en: 'Binomial (n k)' },
  { cmd: '\\text', pt: 'Texto normal', en: 'Plain text' },
];

function getInitialCursorForAst(parsed: MathRow): AstCursor {
  if (parsed.length === 1 && parsed[0].type === 'matrix' && parsed[0].rows[0]?.[0]) {
    return {
      path: [{ nodeId: parsed[0].id, slot: 'cell:0:0' }],
      offset: parsed[0].rows[0][0].length,
    };
  }
  return { path: [], offset: parsed.length };
}

export const EquationModal: React.FC<EquationModalProps> = ({
  open,
  initialSpec,
  defaultFractionSize = 'reduced',
  onClose,
  onInsert,
}) => {
  const { pick, isEn, uiLocale } = useUiLocale();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const initialLatex = initialSpec?.latex || DEFAULT_EQUATION_LATEX;

  const [ast, setAst] = useState<MathRow>(() => parseLatexToAst(initialLatex));
  const [cursor, setCursor] = useState<AstCursor>(() =>
    getInitialCursorForAst(parseLatexToAst(initialLatex))
  );
  const [selection, setSelection] = useState<AstSelection | null>(null);
  const [canvasFocused, setCanvasFocused] = useState(true);

  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  const [rawLatexOverride, setRawLatexOverride] = useState<string | null>(null);
  const [showMathJaxPreview, setShowMathJaxPreview] = useState(false);
  const [copiedLatex, setCopiedLatex] = useState(false);

  const [displayMode, setDisplayMode] = useState(initialSpec?.displayMode ?? true);
  const [label, setLabel] = useState(initialSpec?.label ?? '(1)');
  const [fractionSize, setFractionSize] = useState<EquationFractionSize>(
    initialSpec?.fractionSize ?? defaultFractionSize
  );
  const [customTexts, setCustomTexts] = useState<ChartCustomTextItem[]>(
    () => initialSpec?.customTexts ?? []
  );
  const [customArrows, setCustomArrows] = useState<CustomArrowItem[]>(
    () => initialSpec?.customArrows ?? []
  );
  const [textsSectionOpen, setTextsSectionOpen] = useState<boolean>(() =>
    Boolean(
      (initialSpec?.customTexts?.length || 0) > 0 || (initialSpec?.customArrows?.length || 0) > 0
    )
  );
  const [textsSubMode, setTextsSubMode] = useState<'texts' | 'arrows'>('texts');
  const [selectedTextId, setSelectedTextId] = useState<string | null>(
    () => initialSpec?.customTexts?.[0]?.id || null
  );
  const [selectedArrowId, setSelectedArrowId] = useState<string | null>(
    () => initialSpec?.customArrows?.[0]?.id || null
  );
  const eqPreviewBoxRef = useRef<HTMLDivElement | null>(null);
  const eqDragRef = useRef<{
    kind: 'text' | 'arrow';
    id: string;
    mode: 'move' | 'rotate';
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
    rectW: number;
    rectH: number;
    bw: number;
    bh: number;
    centerClientX: number;
    centerClientY: number;
  } | null>(null);

  const focusCanvas = useCallback(() => {
    setCanvasFocused(true);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
  }, []);

  // Sync modal state whenever opened or editing another equation node
  useEffect(() => {
    if (!open) return;
    const srcLatex = initialSpec?.latex ?? DEFAULT_EQUATION_LATEX;
    const parsed = parseLatexToAst(srcLatex);
    const nextTexts = initialSpec?.customTexts ?? [];
    const nextArrows = initialSpec?.customArrows ?? [];
    setAst(parsed);
    setCursor(getInitialCursorForAst(parsed));
    setSelection(null);
    setUndoStack([]);
    setRedoStack([]);
    setRawLatexOverride(null);
    setCopiedLatex(false);
    setDisplayMode(initialSpec?.displayMode ?? true);
    setLabel(initialSpec?.label ?? '(1)');
    setFractionSize(initialSpec?.fractionSize ?? defaultFractionSize);
    setCustomTexts(nextTexts);
    setCustomArrows(nextArrows);
    setTextsSectionOpen(nextTexts.length > 0 || nextArrows.length > 0);
    setTextsSubMode(nextArrows.length > 0 && nextTexts.length === 0 ? 'arrows' : 'texts');
    setSelectedTextId(nextTexts[0]?.id || null);
    setSelectedArrowId(nextArrows[0]?.id || null);
    setCanvasFocused(true);
    const t = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(t);
  }, [open, initialSpec, defaultFractionSize]);

  const commitEdit = useCallback(
    (nextAst: MathRow, nextCursor: AstCursor, nextSel: AstSelection | null = null) => {
      setUndoStack((prev) => [...prev.slice(-49), { ast: cloneAstRow(ast), cursor }]);
      setRedoStack([]);
      setAst(nextAst);
      setCursor(nextCursor);
      setSelection(nextSel);
      setRawLatexOverride(null);
    },
    [ast, cursor]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, { ast: cloneAstRow(ast), cursor }]);
      setAst(last.ast);
      setCursor(last.cursor);
      setSelection(null);
      setRawLatexOverride(null);
      return prev.slice(0, -1);
    });
    focusCanvas();
  }, [ast, cursor, focusCanvas]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u, { ast: cloneAstRow(ast), cursor }]);
      setAst(next.ast);
      setCursor(next.cursor);
      setSelection(null);
      setRawLatexOverride(null);
      return prev.slice(0, -1);
    });
    focusCanvas();
  }, [ast, cursor, focusCanvas]);

  const serializedLatex = useMemo(() => serializeAstToLatex(ast), [ast]);
  const effectiveLatex = rawLatexOverride !== null ? rawLatexOverride : serializedLatex;
  const hasAnnotations = customTexts.length > 0 || customArrows.length > 0;

  const rendered = useMemo(
    () =>
      renderAnnotatedEquationSvg({
        latex: effectiveLatex || 'x',
        displayMode,
        fractionSize,
        customTexts,
        customArrows,
        label: displayMode ? label : '',
      }),
    [effectiveLatex, displayMode, fractionSize, customTexts, customArrows, label]
  );

  const compositePreview = useMemo(
    () =>
      renderAnnotatedEquationSvg({
        latex: effectiveLatex || 'x',
        displayMode,
        fractionSize,
        customTexts,
        customArrows,
        label: displayMode ? label : '',
        forceCompositeCanvas: true,
      }),
    [effectiveLatex, displayMode, fractionSize, customTexts, customArrows, label]
  );

  const textOverlayMetrics = useMemo(
    () => extractCustomTextOverlayPositions(compositePreview.svg),
    [compositePreview.svg]
  );
  const arrowOverlayMetrics = useMemo(
    () => extractCustomArrowOverlayPositions(compositePreview.svg),
    [compositePreview.svg]
  );

  const ommlStatus = useMemo(
    () => checkLatexOmmlSupport(effectiveLatex),
    [effectiveLatex]
  );

  const matrixContext = useMemo(() => getActiveMatrixContext(ast, cursor), [ast, cursor]);
  const commandHint = useMemo(() => extractPrecedingCommandHint(ast, cursor), [ast, cursor]);
  const breadcrumb = useMemo(() => getCursorBreadcrumb(ast, cursor, uiLocale), [ast, cursor, uiLocale]);
  const nextEmptyCursor = useMemo(() => findNextEmptySlotCursor(ast, cursor), [ast, cursor]);
  const hasSelection = !!(selection && selection.start !== selection.end);

  const matchingHints = useMemo(() => {
    if (!commandHint) return [];
    const q = commandHint.toLowerCase();
    const out: { cmd: string; preview: string; label: string }[] = [];
    for (const st of STRUCTURE_AUTOCOMPLETE) {
      if (st.cmd.toLowerCase().startsWith(q)) {
        const lbl = isEn ? st.en : st.pt;
        out.push({ cmd: st.cmd, preview: lbl.split(' ')[0], label: lbl });
      }
    }
    for (const sym of MATH_SYMBOLS) {
      if (sym.latex.toLowerCase().startsWith(q)) {
        out.push({ cmd: sym.latex, preview: sym.display, label: sym.title });
      }
    }
    for (const fn of KNOWN_FUNCTIONS) {
      const fCmd = `\\${fn}`;
      if (fCmd.toLowerCase().startsWith(q)) {
        out.push({ cmd: fCmd, preview: fn, label: isEn ? `Function ${fn}` : `Função ${fn}` });
      }
    }
    return out.slice(0, 6);
  }, [commandHint, isEn]);

  if (!open) return null;

  const handleInsertStructure = (spec: StructureInsertSpec) => {
    const res = insertStructureAtCursor(ast, cursor, selection, spec);
    commitEdit(res.root, res.cursor, res.selection);
    focusCanvas();
  };

  const handleInsertSymbol = (sym: SymbolDef) => {
    const res = insertNodesAtCursor(ast, cursor, selection, [
      { id: nextMathId('s'), type: 'symbol', display: sym.display, latex: sym.latex },
    ]);
    commitEdit(res.root, res.cursor, res.selection);
    focusCanvas();
  };

  const handleInsertFragmentLatex = (fragmentLatex: string) => {
    const parsedNodes = parseLatexToAst(fragmentLatex);
    if (parsedNodes.length === 0) return;
    const res = insertNodesAtCursor(ast, cursor, selection, parsedNodes);
    commitEdit(res.root, res.cursor, res.selection);
    focusCanvas();
  };

  const handleApplyPresetLatex = (tplLatex: string) => {
    const parsed = parseLatexToAst(tplLatex);
    commitEdit(parsed, { path: [], offset: parsed.length }, null);
    focusCanvas();
  };

  const handleClear = () => {
    commitEdit([], { path: [], offset: 0 }, null);
    focusCanvas();
  };

  const handleCopyLatex = async () => {
    const text = effectiveLatex || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLatex(true);
      window.setTimeout(() => setCopiedLatex(false), 1800);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  const applyAutocompleteCmd = (cmd: string) => {
    if (!commandHint) return;
    const row = getRowAtPath(ast, cursor.path);
    if (!row) return;
    const startIdx = cursor.offset - commandHint.length;
    if (startIdx < 0) return;

    const chars = cmd.slice(1).split('').map((ch) => ({
      id: nextMathId('c'),
      type: 'char' as const,
      value: ch,
    }));
    const withCmd = insertNodesAtCursor(
      ast,
      { path: cursor.path, offset: startIdx },
      { path: cursor.path, start: startIdx, end: cursor.offset },
      [{ id: nextMathId('c'), type: 'char', value: '\\' }, ...chars]
    );
    const resolved = resolveBackslashCommand(withCmd.root, withCmd.cursor);
    if (resolved) {
      commitEdit(resolved.root, resolved.cursor, resolved.selection);
    } else {
      const sym = findSymbolByCommand(cmd);
      if (sym) {
        const symRes = insertNodesAtCursor(
          ast,
          { path: cursor.path, offset: startIdx },
          { path: cursor.path, start: startIdx, end: cursor.offset },
          [{ id: nextMathId('s'), type: 'symbol', display: sym.display, latex: sym.latex }]
        );
        commitEdit(symRes.root, symRes.cursor, null);
      }
    }
    focusCanvas();
  };

  const buildCurrentSpec = (): EquationSpec => ({
    latex: effectiveLatex || 'x',
    displayMode,
    label,
    fractionSize,
    ...(customTexts.length > 0 ? { customTexts } : {}),
    ...(customArrows.length > 0 ? { customArrows } : {}),
  });

  const handleExportEquationPng = async () => {
    return exportSvgToPngDownload(compositePreview.svg, 'equacao', {
      backgroundColor: '#FFFFFF',
      scale: 3,
    });
  };

  const handleExportEquationSvg = () => {
    const blob = new Blob([compositePreview.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'equacao.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const mod = e.ctrlKey || e.metaKey;

    if (mod && e.key === 'Enter') {
      e.preventDefault();
      onInsert(buildCurrentSpec(), rendered.dataUrl);
      return;
    }

    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      handleUndo();
      return;
    }
    if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
      e.preventDefault();
      handleRedo();
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) {
        const row = getRowAtPath(ast, cursor.path);
        if (row && cursor.offset > 0) {
          const anchor = selection ? (selection.start === cursor.offset ? selection.end : selection.start) : cursor.offset;
          const nextOff = cursor.offset - 1;
          setCursor({ path: cursor.path, offset: nextOff });
          setSelection({ path: cursor.path, start: anchor, end: nextOff });
        }
        return;
      }
      setSelection(null);
      setCursor(moveCursorLeft(ast, cursor));
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) {
        const row = getRowAtPath(ast, cursor.path);
        if (row && cursor.offset < row.length) {
          const anchor = selection ? (selection.start === cursor.offset ? selection.end : selection.start) : cursor.offset;
          const nextOff = cursor.offset + 1;
          setCursor({ path: cursor.path, offset: nextOff });
          setSelection({ path: cursor.path, start: anchor, end: nextOff });
        }
        return;
      }
      setSelection(null);
      setCursor(moveCursorRight(ast, cursor));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelection(null);
      setCursor(moveCursorVertical(ast, cursor, 'up'));
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelection(null);
      setCursor(moveCursorVertical(ast, cursor, 'down'));
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (commandHint && matchingHints.length > 0 && !e.shiftKey) {
        applyAutocompleteCmd(matchingHints[0].cmd);
        return;
      }
      setSelection(null);
      setCursor(moveCursorTab(ast, cursor, e.shiftKey));
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      setSelection(null);
      setCursor({ path: cursor.path, offset: 0 });
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      const row = getRowAtPath(ast, cursor.path);
      setSelection(null);
      setCursor({ path: cursor.path, offset: row ? row.length : 0 });
      return;
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      const res = handleKeyBackspace(ast, cursor, selection);
      commitEdit(res.root, res.cursor, res.selection);
      return;
    }

    if (e.key === 'Delete') {
      e.preventDefault();
      if (selection && selection.start !== selection.end) {
        const del = deleteSelectedRange(ast, selection);
        if (del) commitEdit(del.root, del.cursor, null);
        return;
      }
      const nextPos = moveCursorRight(ast, cursor);
      if (nextPos.path.length === cursor.path.length && nextPos.offset > cursor.offset) {
        const res = handleKeyBackspace(ast, nextPos, null);
        commitEdit(res.root, res.cursor, null);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (commandHint) {
        const resolved = resolveBackslashCommand(ast, cursor);
        if (resolved) {
          commitEdit(resolved.root, resolved.cursor, resolved.selection);
          return;
        }
        if (matchingHints.length > 0) {
          applyAutocompleteCmd(matchingHints[0].cmd);
          return;
        }
      }
      if (e.shiftKey && cursor.path.length > 0) {
        setSelection(null);
        setCursor(exitCurrentStructure(ast, cursor));
        return;
      }
      if (matrixContext) {
        const res = mutateActiveMatrix(ast, cursor, matrixContext, 'add-row');
        commitEdit(res.root, res.cursor, res.selection);
        return;
      }
      if (cursor.path.length > 0) {
        setSelection(null);
        setCursor(exitCurrentStructure(ast, cursor));
      }
    }
  };

  const handleCanvasInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;

    let workingRoot = ast;
    let workingCursor = cursor;
    let workingSelection = selection;

    for (const ch of val) {
      const res = handleTypedCharacter(workingRoot, workingCursor, workingSelection, ch);
      workingRoot = res.root;
      workingCursor = res.cursor;
      workingSelection = res.selection;
    }

    commitEdit(workingRoot, workingCursor, workingSelection);
  };

  const handleCanvasPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text/plain')?.trim();
    if (!pasted) return;
    e.preventDefault();
    const cleaned = pasted.replace(/^\$+|\$+$/g, '').trim();
    const parsedNodes = parseLatexToAst(cleaned);
    if (parsedNodes.length > 0) {
      const res = insertNodesAtCursor(ast, cursor, selection, parsedNodes);
      commitEdit(res.root, res.cursor, res.selection);
    }
  };

  const handleRawLatexChange = (nextRaw: string) => {
    setRawLatexOverride(nextRaw);
    try {
      const reparsed = parseLatexToAst(nextRaw);
      setAst(reparsed);
      setCursor({ path: [], offset: reparsed.length });
      setSelection(null);
    } catch {
      // keep rawLatexOverride for MathJax preview even if incomplete while typing
    }
  };

  const quickBarStructures: { label: string; title: string; spec: StructureInsertSpec }[] = [
    { label: 'a/b', title: pick('Fração empilhada (/)', 'Stacked fraction (/)'), spec: { kind: 'frac' } },
    { label: 'xⁿ', title: pick('Expoente (^)', 'Superscript (^)'), spec: { kind: 'script', mode: 'sup' } },
    { label: 'xₙ', title: pick('Subscrito (_)', 'Subscript (_)'), spec: { kind: 'script', mode: 'sub' } },
    { label: '√x', title: pick('Raiz quadrada', 'Square root'), spec: { kind: 'sqrt', hasIndex: false } },
    { label: '( )', title: pick('Parênteses adaptáveis', 'Adaptive parentheses'), spec: { kind: 'delim', pair: 'paren' } },
    { label: '|x|', title: pick('Valor absoluto', 'Absolute value'), spec: { kind: 'delim', pair: 'abs' } },
    { label: pick('{ Sis.', '{ Sys.'), title: pick('Sistema de 2 equações (caderno)', '2-equation system (notebook)'), spec: { kind: 'matrix', env: 'cases', rows: 2, cols: 1 } },
    { label: '∑', title: pick('Somatório com limites', 'Summation with limits'), spec: { kind: 'nary', op: 'sum', withLimits: true } },
    { label: '∫', title: pick('Integral definida', 'Definite integral'), spec: { kind: 'nary', op: 'int', withLimits: true } },
    { label: '[M]', title: pick('Matriz 2×2', '2×2 Matrix'), spec: { kind: 'matrix', env: 'pmatrix', rows: 2, cols: 2 } },
    { label: 'x̄', title: pick('Média / Barra superior', 'Mean / Overbar'), spec: { kind: 'accent', accent: 'bar' } },
    { label: '␣', title: pick('Inserir espaço horizontal (Espaço)', 'Insert horizontal space (Space)'), spec: { kind: 'space', spaceKind: 'space' } },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick('Editor Visual de Equações', 'Visual Equation Editor')}
    >
      <div
        className="w-full max-w-5xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[95vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 sm:px-5 py-2.5 border-b"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Sigma className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
            <h2 className="font-editorial-display text-sm sm:text-base font-semibold truncate">
              {pick('Editor Visual de Equações', 'Visual Equation Editor')}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
              style={{
                color:
                  ommlStatus.supported && !hasAnnotations
                    ? 'var(--ok-ink, #047857)'
                    : 'var(--warn-ink, #B45309)',
              }}
            >
              {ommlStatus.supported && !hasAnnotations && <Check className="w-3 h-3" />}
              {ommlStatus.supported && !hasAnnotations
                ? pick('OMML nativo editável no Word (.DOCX)', 'Native editable OMML in Word (.DOCX)')
                : pick('Imagem vetorial/PNG no Word (.DOCX)', 'Vector/PNG image in Word (.DOCX)')}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={pick('Fechar editor de equações', 'Close equation editor')}
              className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Word-style Ribbon */}
        <EquationRibbon
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClear}
          onInsertStructure={handleInsertStructure}
          onInsertSymbol={handleInsertSymbol}
          onInsertFragmentLatex={handleInsertFragmentLatex}
          onInsertPresetLatex={handleApplyPresetLatex}
        />

        {/* Scrollable Workspace */}
        <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3 text-xs flex-1">
          {/* Interactive Visual Equation Sheet (Focal Hero Stage) */}
          <div className="space-y-2">
            {/* Slot Breadcrumb & Click-Friendly Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <nav aria-label={pick('Localização na equação', 'Location in equation')} className="flex items-center flex-wrap gap-1 min-w-0">
                <span className="text-[var(--text-subtle)] mr-0.5">{pick('Posição:', 'Position:')}</span>
                {breadcrumb.map((item, idx) => {
                  const isLast = idx === breadcrumb.length - 1;
                  return (
                    <React.Fragment key={`${item.label}-${idx}`}>
                      {idx > 0 && <span className="text-[var(--text-subtle)]">/</span>}
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSelection(null);
                          setCursor(item.cursor);
                          focusCanvas();
                        }}
                        className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                          isLast
                            ? 'font-semibold text-[var(--accent-ink)] bg-[var(--accent-soft)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {item.label}
                      </button>
                    </React.Fragment>
                  );
                })}
              </nav>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  title={pick('Ir para o espaço anterior (Shift+Tab)', 'Go to previous slot (Shift+Tab)')}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSelection(null);
                    setCursor(moveCursorTab(ast, cursor, true));
                    focusCanvas();
                  }}
                  className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer hover:border-[var(--accent-ink)] whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>{pick('Anterior', 'Previous')}</span>
                </button>
                <button
                  type="button"
                  title={pick('Avançar para o próximo espaço (Tab)', 'Move to next slot (Tab)')}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSelection(null);
                    setCursor(moveCursorTab(ast, cursor, false));
                    focusCanvas();
                  }}
                  className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer hover:border-[var(--accent-ink)] whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <span>{pick('Seguinte', 'Next')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                {nextEmptyCursor && (
                  <button
                    type="button"
                    title={pick('Saltar diretamente para o próximo quadrado vazio', 'Jump directly to next empty slot')}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSelection(null);
                      setCursor(nextEmptyCursor);
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer font-medium whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-ink)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    <SquareDashed className="w-3 h-3" />
                    <span>{pick('Próx. vazio', 'Next empty')}</span>
                  </button>
                )}
                {cursor.path.length > 0 && (
                  <button
                    type="button"
                    title={pick('Sair da estrutura atual para continuar a fórmula (Enter)', 'Exit current structure to continue formula (Enter)')}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSelection(null);
                      setCursor(exitCurrentStructure(ast, cursor));
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer hover:border-[var(--accent-ink)] whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <CornerUpRight className="w-3 h-3" />
                    <span>{pick('Sair', 'Exit')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Visual Paper Canvas */}
            <div
              data-testid="visual-equation-canvas"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  e.preventDefault();
                  setSelection(null);
                  setCursor({ path: [], offset: ast.length });
                }
                focusCanvas();
              }}
              className={`relative rounded-xl border bg-white px-5 py-7 sm:py-9 min-h-[126px] flex items-center justify-between cursor-text transition-shadow overflow-x-auto ${
                canvasFocused
                  ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              {/* Hidden keyboard/mobile input bridge */}
              <input
                ref={inputRef}
                type="text"
                value=""
                onChange={handleCanvasInputChange}
                onKeyDown={handleCanvasKeyDown}
                onPaste={handleCanvasPaste}
                onFocus={() => setCanvasFocused(true)}
                onBlur={() => setCanvasFocused(false)}
                aria-label={pick('Campo de digitação visual da equação', 'Visual equation typing field')}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                className="sr-only"
              />

              <div className="flex-1 flex justify-center items-center text-[24px] sm:text-[28px] leading-normal px-2">
                <MathAstRenderer
                  root={ast}
                  cursor={cursor}
                  selection={selection}
                  focused={canvasFocused}
                  fractionSize={fractionSize}
                  onSelectCursor={(c) => {
                    setSelection(null);
                    setCursor(c);
                    focusCanvas();
                  }}
                  onStartDragSelection={(c) => {
                    setSelection(null);
                    setCursor(c);
                    focusCanvas();
                  }}
                  onExtendDragSelection={(c) => {
                    if (
                      c.path.length === cursor.path.length &&
                      JSON.stringify(c.path) === JSON.stringify(cursor.path)
                    ) {
                      const anchor = selection ? selection.start : cursor.offset;
                      setCursor(c);
                      setSelection({ path: c.path, start: anchor, end: c.offset });
                    }
                  }}
                />
              </div>

              {displayMode && label && (
                <span className="ml-4 font-serif text-base text-slate-700 shrink-0 select-none">
                  {label}
                </span>
              )}
            </div>

            {/* 1-Click Quick-Build Strip & Keyboard Hint */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5">
                <span className="text-[11px] font-medium text-[var(--text-subtle)] shrink-0 mr-1">
                  {pick('Blocos rápidos:', 'Quick blocks:')}
                </span>
                {quickBarStructures.map((qb) => (
                  <button
                    key={qb.label}
                    type="button"
                    title={qb.title}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleInsertStructure(qb.spec)}
                    className="px-2 py-1 rounded border text-xs font-serif cursor-pointer hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    {qb.label}
                  </button>
                ))}
              </div>

              <span className="text-[11px] text-[var(--text-subtle)]">
                {pick('Atalhos:', 'Shortcuts:')} <code className="font-mono">/</code> {pick('fração', 'fraction')} ·{' '}
                <code className="font-mono">^</code> {pick('expoente', 'exponent')} ·{' '}
                <code className="font-mono">_</code> {pick('índice', 'subscript')} ·{' '}
                <code className="font-mono">{pick('Espaço', 'Space')}</code> {pick('espaço', 'space')} ·{' '}
                <code className="font-mono">Enter</code> {pick('nova equação', 'new equation')} ·{' '}
                <code className="font-mono">Shift+Enter</code> {pick('sair', 'exit')}
              </span>
            </div>

            {/* Contextual Selection Wrap Actions */}
            {hasSelection && (
              <div
                className="flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px]"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent-ink)',
                }}
              >
                <span className="font-semibold text-[var(--accent-ink)] mr-1">
                  {pick('Envolver seleção:', 'Wrap selection:')}
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertStructure({ kind: 'frac' })}
                  className="px-2 py-0.5 rounded border bg-white text-slate-900 border-slate-200 hover:border-blue-500 cursor-pointer"
                >
                  {pick('Fração (a/b)', 'Fraction (a/b)')}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertStructure({ kind: 'delim', pair: 'paren' })}
                  className="px-2 py-0.5 rounded border bg-white text-slate-900 border-slate-200 hover:border-blue-500 cursor-pointer"
                >
                  {pick('Parênteses ( )', 'Parentheses ( )')}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertStructure({ kind: 'sqrt', hasIndex: false })}
                  className="px-2 py-0.5 rounded border bg-white text-slate-900 border-slate-200 hover:border-blue-500 cursor-pointer"
                >
                  {pick('Raiz √', 'Root √')}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertStructure({ kind: 'script', mode: 'sup' })}
                  className="px-2 py-0.5 rounded border bg-white text-slate-900 border-slate-200 hover:border-blue-500 cursor-pointer"
                >
                  {pick('Base de expoente', 'Exponent base')}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleInsertStructure({ kind: 'accent', accent: 'mathbf' })}
                  className="px-2 py-0.5 rounded border bg-white text-slate-900 border-slate-200 hover:border-blue-500 cursor-pointer"
                >
                  {pick('Negrito Vetor', 'Bold Vector')}
                </button>
              </div>
            )}

            {/* Live UnicodeMath Command Hint Bar */}
            {matchingHints.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <span className="text-[var(--text-subtle)] font-medium mr-1">
                  {pick('Completar comando', 'Complete command')} (<kbd className="font-mono">{pick('Espaço', 'Space')}</kbd> {pick('ou', 'or')} <kbd className="font-mono">Tab</kbd>):
                </span>
                {matchingHints.map((h) => (
                  <button
                    key={h.cmd}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyAutocompleteCmd(h.cmd)}
                    className="px-2 py-0.5 rounded border flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <span className="font-serif font-semibold text-xs">{h.preview}</span>
                    <span className="font-mono text-[var(--accent-ink)]">{h.cmd}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Contextual Matrix / System / Aligned Editing Bar */}
            {matrixContext && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[11px]"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent-ink)',
                }}
              >
                <span className="font-semibold text-[var(--accent-ink)]">
                  {matrixContext.env === 'cases'
                    ? matrixContext.colCount === 1
                      ? pick('Sistema de Equações', 'System of Equations')
                      : pick('Sistema por Partes', 'Piecewise System')
                    : matrixContext.env === 'aligned'
                    ? pick('Alinhamento', 'Alignment')
                    : pick('Matriz', 'Matrix')}{' '}
                  ({matrixContext.rowCount}×{matrixContext.colCount}) · L{matrixContext.activeRow + 1}
                  {matrixContext.colCount > 1 ? `C${matrixContext.activeCol + 1}` : ''}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={pick('Adicionar linha à matriz', 'Add row to matrix')}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const res = mutateActiveMatrix(ast, cursor, matrixContext, 'add-row');
                      commitEdit(res.root, res.cursor);
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 hover:border-blue-500"
                  >
                    <Rows className="w-3 h-3" />
                    <Plus className="w-3 h-3" />{' '}
                    {matrixContext.env === 'cases' ? pick('Equação', 'Equation') : pick('Linha', 'Row')}
                  </button>
                  <button
                    type="button"
                    aria-label={pick('Remover linha da matriz', 'Remove row from matrix')}
                    disabled={matrixContext.rowCount <= 1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const res = mutateActiveMatrix(ast, cursor, matrixContext, 'del-row');
                      commitEdit(res.root, res.cursor);
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 disabled:opacity-40"
                  >
                    <Minus className="w-3 h-3" />{' '}
                    {matrixContext.env === 'cases' ? pick('Equação', 'Equation') : pick('Linha', 'Row')}
                  </button>
                  {matrixContext.env === 'cases' || matrixContext.env === 'aligned' ? (
                    <button
                      type="button"
                      aria-label={
                        matrixContext.colCount === 1
                          ? pick('Adicionar coluna de condição', 'Add condition column')
                          : pick('Voltar a 1 coluna (sistema de caderno)', 'Return to 1 column (notebook system)')
                      }
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const res = mutateActiveMatrix(
                          ast,
                          cursor,
                          matrixContext,
                          matrixContext.colCount === 1 ? 'add-col' : 'del-col'
                        );
                        commitEdit(res.root, res.cursor);
                        focusCanvas();
                      }}
                      className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 hover:border-blue-500"
                    >
                      <Columns className="w-3 h-3" />
                      {matrixContext.colCount === 1
                        ? pick('+ Condição (2 col.)', '+ Condition (2 cols)')
                        : pick('1 Coluna (Caderno)', '1 Column (Notebook)')}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={pick('Adicionar coluna à matriz', 'Add column to matrix')}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const res = mutateActiveMatrix(ast, cursor, matrixContext, 'add-col');
                          commitEdit(res.root, res.cursor);
                          focusCanvas();
                        }}
                        className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 hover:border-blue-500"
                      >
                        <Columns className="w-3 h-3" />
                        <Plus className="w-3 h-3" /> {pick('Coluna', 'Column')}
                      </button>
                      <button
                        type="button"
                        aria-label={pick('Remover coluna da matriz', 'Remove column from matrix')}
                        disabled={matrixContext.colCount <= 1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const res = mutateActiveMatrix(ast, cursor, matrixContext, 'del-col');
                          commitEdit(res.root, res.cursor);
                          focusCanvas();
                        }}
                        className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 disabled:opacity-40"
                      >
                        <Minus className="w-3 h-3" /> {pick('Coluna', 'Column')}
                      </button>
                    </>
                  )}
                  <select
                    value={matrixContext.env}
                    aria-label={pick('Alterar delimitador da matriz', 'Change matrix delimiter')}
                    onChange={(e) => {
                      const res = mutateActiveMatrix(ast, cursor, matrixContext, {
                        env: e.target.value as MatrixEnvKind,
                      });
                      commitEdit(res.root, res.cursor);
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border bg-white text-slate-900 border-slate-200"
                  >
                    <option value="cases">{pick('{ Sistema', '{ System')}</option>
                    <option value="aligned">{pick('Alinhamento', 'Aligned')}</option>
                    <option value="pmatrix">( )</option>
                    <option value="bmatrix">[ ]</option>
                    <option value="vmatrix">| |</option>
                    <option value="Bmatrix">{'{ }'}</option>
                    <option value="matrix">{pick('Sem borda', 'No border')}</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Always-Visible Live LaTeX Translation Panel Directly Below Canvas */}
          <div
            data-testid="latex-translation-panel"
            className="p-3 rounded-lg border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="font-semibold text-xs" htmlFor="equation-raw-latex">
                  {pick('Tradução LaTeX', 'LaTeX Translation')}
                </label>
                <span className="text-[11px] text-[var(--text-subtle)]">
                  {pick('(sincronizada em tempo real nos dois sentidos)', '(synced live in both directions)')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {rendered.error ? (
                  <span className="text-[11px] text-[var(--danger-ink)]">{rendered.error}</span>
                ) : (
                  <span className="text-[11px] font-medium" style={{ color: 'var(--ok-ink, #047857)' }}>
                    {pick('Sintaxe válida', 'Valid syntax')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCopyLatex}
                  disabled={!effectiveLatex}
                  className="px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40 hover:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {copiedLatex ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLatex ? pick('Copiado', 'Copied') : pick('Copiar LaTeX', 'Copy LaTeX')}</span>
                </button>
                <button
                  type="button"
                  aria-expanded={showMathJaxPreview}
                  onClick={() => setShowMathJaxPreview((v) => !v)}
                  className="px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: showMathJaxPreview ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    borderColor: showMathJaxPreview ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: showMathJaxPreview ? 'var(--accent-ink)' : 'var(--text-ink)',
                  }}
                >
                  <Eye className="w-3 h-3" />
                  <span>{showMathJaxPreview ? pick('Ocultar SVG', 'Hide SVG') : pick('Pré-visualizar SVG', 'Preview SVG')}</span>
                </button>
              </div>
            </div>

            <textarea
              id="equation-raw-latex"
              rows={2}
              value={effectiveLatex}
              onChange={(e) => handleRawLatexChange(e.target.value)}
              placeholder={pick('Escreva ou cole código LaTeX diretamente aqui...', 'Type or paste LaTeX code directly here...')}
              className="w-full p-2 rounded border font-code text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />

            {showMathJaxPreview && (
              <div className="flex items-center gap-3 pt-1">
                <span className="text-[11px] text-[var(--text-subtle)] shrink-0">
                  {pick('Saída tipográfica (MathJax):', 'Typeset output (MathJax):')}
                </span>
                <div
                  className="flex-1 px-3 py-2 rounded border bg-white flex justify-center overflow-x-auto"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <img src={rendered.dataUrl} alt={effectiveLatex} className="max-h-24" />
                </div>
              </div>
            )}
          </div>

          {/* Textos e Setas (Indicações visuais, setas personalizáveis e Exportação PNG) */}
          <div
            data-testid="equation-texts-and-arrows-card"
            className="rounded-lg border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: textsSectionOpen ? 'var(--accent-ink)' : 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              data-testid="equation-texts-arrows-toggle"
              aria-expanded={textsSectionOpen}
              onClick={() => setTextsSectionOpen((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <MoveUpRight className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
                <span className="font-semibold text-xs text-[var(--text-ink)] whitespace-nowrap">
                  {pick('Textos e Setas', 'Texts & Arrows')}
                </span>
                {(customTexts.length > 0 || customArrows.length > 0) && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    {customTexts.length + customArrows.length}
                  </span>
                )}
                <span className="text-[11px] text-[var(--text-subtle)] truncate hidden sm:inline">
                  {pick('Indicações visuais, textos livres e setas retas/curvas', 'Visual callouts, free text, and straight/curved arrows')}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent-ink)] font-medium shrink-0">
                <span>{textsSectionOpen ? pick('Recolher', 'Collapse') : pick('Abrir', 'Open')}</span>
                {textsSectionOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </div>
            </button>

            {textsSectionOpen && (
              <div
                className="p-3 border-t grid grid-cols-1 lg:grid-cols-12 gap-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="lg:col-span-5">
                  <TextsAndArrowsSection
                    texts={customTexts}
                    onChangeTexts={setCustomTexts}
                    selectedTextId={selectedTextId}
                    onSelectTextId={setSelectedTextId}
                    arrows={customArrows}
                    onChangeArrows={setCustomArrows}
                    selectedArrowId={selectedArrowId}
                    onSelectArrowId={setSelectedArrowId}
                    activeSubMode={textsSubMode}
                    onChangeSubMode={setTextsSubMode}
                    inputStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                    surfaceInputStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </div>

                <div className="lg:col-span-7 flex flex-col justify-center">
                  <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                    <div className="flex items-center justify-between gap-2 mb-2 text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-800">
                        {pick('Pré-visualização anotada da equação', 'Annotated equation preview')}
                      </span>
                      <span>
                        {pick('Arraste textos e setas diretamente sobre a folha', 'Drag texts and arrows directly onto the sheet')}
                      </span>
                    </div>
                    <div
                      ref={eqPreviewBoxRef}
                      data-testid="equation-annotated-preview-box"
                      className="relative rounded border border-slate-100 bg-white overflow-hidden select-none"
                    >
                      <img
                        src={compositePreview.dataUrl}
                        alt={effectiveLatex || pick('Equação anotada', 'Annotated equation')}
                        data-testid="equation-annotated-preview-img"
                        draggable={false}
                        className="w-full h-auto block pointer-events-none"
                      />
                      {(textOverlayMetrics.items.length > 0 ||
                        arrowOverlayMetrics.items.length > 0) && (
                        <div className="absolute inset-0 pointer-events-none">
                          {arrowOverlayMetrics.items.map((metric) => {
                            const item = customArrows.find((a) => a.id === metric.id);
                            if (!item) return null;
                            const leftPct = (metric.sx / arrowOverlayMetrics.viewBoxW) * 100;
                            const topPct = (metric.sy / arrowOverlayMetrics.viewBoxH) * 100;
                            const isSel =
                              selectedArrowId === item.id && textsSubMode === 'arrows';
                            const arrowAppearance = resolveCustomArrowOverlayAppearance(
                              item,
                              isSel
                            );
                            const estW = Math.max(44, Math.min(260, metric.len));
                            const estH = Math.max(
                              26,
                              Math.min(110, Math.abs(item.curvature) + 28)
                            );

                            return (
                              <div
                                key={item.id}
                                data-testid={`eq-custom-arrow-handle-${item.id}`}
                                onPointerDown={(e) => {
                                  if (e.button !== 0) return;
                                  e.stopPropagation();
                                  const boxEl = eqPreviewBoxRef.current;
                                  if (!boxEl) return;
                                  const rect = boxEl.getBoundingClientRect();
                                  e.currentTarget.setPointerCapture?.(e.pointerId);
                                  setSelectedArrowId(item.id);
                                  setTextsSubMode('arrows');
                                  eqDragRef.current = {
                                    kind: 'arrow',
                                    id: item.id,
                                    mode: 'move',
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    startXPct: item.xPct,
                                    startYPct: item.yPct,
                                    rectW: Math.max(100, rect.width),
                                    rectH: Math.max(80, rect.height),
                                    bw: metric.bw,
                                    bh: metric.bh,
                                    centerClientX: rect.left + (leftPct / 100) * rect.width,
                                    centerClientY: rect.top + (topPct / 100) * rect.height,
                                  };
                                }}
                                onPointerMove={(e) => {
                                  const d = eqDragRef.current;
                                  if (
                                    !d ||
                                    d.kind !== 'arrow' ||
                                    d.id !== item.id ||
                                    d.mode !== 'move'
                                  )
                                    return;
                                  e.stopPropagation();
                                  const dxPx = e.clientX - d.startClientX;
                                  const dyPx = e.clientY - d.startClientY;
                                  const svgDx = dxPx * (arrowOverlayMetrics.viewBoxW / d.rectW);
                                  const svgDy = dyPx * (arrowOverlayMetrics.viewBoxH / d.rectH);
                                  const newXPct =
                                    Math.round((d.startXPct + (svgDx / d.bw) * 100) * 10) / 10;
                                  const newYPct =
                                    Math.round((d.startYPct + (svgDy / d.bh) * 100) * 10) / 10;
                                  setCustomArrows((prev) =>
                                    prev.map((a) =>
                                      a.id === d.id ? { ...a, xPct: newXPct, yPct: newYPct } : a
                                    )
                                  );
                                }}
                                onPointerUp={(e) => {
                                  if (eqDragRef.current?.id === item.id) {
                                    e.stopPropagation();
                                    eqDragRef.current = null;
                                  }
                                }}
                                onPointerCancel={() => {
                                  eqDragRef.current = null;
                                }}
                                title={pick('Arraste para mover a seta na equação', 'Drag to move arrow on equation')}
                                style={{
                                  left: `${leftPct}%`,
                                  top: `${topPct}%`,
                                  width: `${estW}px`,
                                  height: `${estH}px`,
                                  transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                                  ...arrowAppearance.boxInlineStyle,
                                }}
                                className={`absolute pointer-events-auto cursor-move rounded transition-colors ${
                                  arrowAppearance.allowHoverOutline
                                    ? 'hover:border hover:border-dashed hover:border-emerald-400/70'
                                    : ''
                                }`}
                              >
                                {isSel && arrowAppearance.showPoint && (
                                  <div
                                    data-testid="eq-canvas-arrow-rotate-handle"
                                    title={pick('Arraste para rodar a seta', 'Drag to rotate arrow')}
                                    onPointerDown={(e) => {
                                      if (e.button !== 0) return;
                                      e.stopPropagation();
                                      const boxEl = eqPreviewBoxRef.current;
                                      if (!boxEl) return;
                                      const rect = boxEl.getBoundingClientRect();
                                      e.currentTarget.setPointerCapture?.(e.pointerId);
                                      eqDragRef.current = {
                                        kind: 'arrow',
                                        id: item.id,
                                        mode: 'rotate',
                                        startClientX: e.clientX,
                                        startClientY: e.clientY,
                                        startXPct: item.xPct,
                                        startYPct: item.yPct,
                                        rectW: rect.width,
                                        rectH: rect.height,
                                        bw: metric.bw,
                                        bh: metric.bh,
                                        centerClientX: rect.left + (leftPct / 100) * rect.width,
                                        centerClientY: rect.top + (topPct / 100) * rect.height,
                                      };
                                    }}
                                    onPointerMove={(e) => {
                                      const d = eqDragRef.current;
                                      if (
                                        !d ||
                                        d.kind !== 'arrow' ||
                                        d.id !== item.id ||
                                        d.mode !== 'rotate'
                                      )
                                        return;
                                      e.stopPropagation();
                                      let deg = Math.round(
                                        (Math.atan2(
                                          e.clientY - d.centerClientY,
                                          e.clientX - d.centerClientX
                                        ) *
                                          180) /
                                          Math.PI +
                                          90
                                      );
                                      while (deg > 180) deg -= 360;
                                      while (deg < -180) deg += 360;
                                      setCustomArrows((prev) =>
                                        prev.map((a) =>
                                          a.id === d.id ? { ...a, rotation: deg } : a
                                        )
                                      );
                                    }}
                                    onPointerUp={(e) => {
                                      if (eqDragRef.current?.id === item.id) {
                                        e.stopPropagation();
                                        eqDragRef.current = null;
                                      }
                                    }}
                                    onPointerCancel={() => {
                                      eqDragRef.current = null;
                                    }}
                                    className="absolute -top-5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-emerald-600 border-2 border-white shadow cursor-grab active:cursor-grabbing"
                                  />
                                )}
                              </div>
                            );
                          })}

                          {textOverlayMetrics.items.map((metric) => {
                            const item = customTexts.find((t) => t.id === metric.id);
                            if (!item) return null;
                            const leftPct = (metric.sx / textOverlayMetrics.viewBoxW) * 100;
                            const topPct = (metric.sy / textOverlayMetrics.viewBoxH) * 100;
                            const isSel =
                              selectedTextId === item.id && textsSubMode === 'texts';
                            const textAppearance = resolveCustomTextOverlayAppearance(item);
                            const lines = item.text.split(/\r?\n/);
                            const maxChars = Math.max(...lines.map((l) => l.length), 3);
                            const fSize = Math.max(10, item.fontSize ?? 13);
                            const estW = Math.max(48, Math.min(240, maxChars * fSize * 0.62 + 16));
                            const estH = Math.max(24, lines.length * fSize * 1.25 + 10);

                            return (
                              <div
                                key={item.id}
                                data-testid={`eq-custom-text-handle-${item.id}`}
                                onPointerDown={(e) => {
                                  if (e.button !== 0) return;
                                  e.stopPropagation();
                                  const boxEl = eqPreviewBoxRef.current;
                                  if (!boxEl) return;
                                  const rect = boxEl.getBoundingClientRect();
                                  e.currentTarget.setPointerCapture?.(e.pointerId);
                                  setSelectedTextId(item.id);
                                  setTextsSubMode('texts');
                                  eqDragRef.current = {
                                    kind: 'text',
                                    id: item.id,
                                    mode: 'move',
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    startXPct: item.xPct,
                                    startYPct: item.yPct,
                                    rectW: Math.max(100, rect.width),
                                    rectH: Math.max(80, rect.height),
                                    bw: metric.bw,
                                    bh: metric.bh,
                                    centerClientX: rect.left + (leftPct / 100) * rect.width,
                                    centerClientY: rect.top + (topPct / 100) * rect.height,
                                  };
                                }}
                                onPointerMove={(e) => {
                                  const d = eqDragRef.current;
                                  if (
                                    !d ||
                                    d.kind !== 'text' ||
                                    d.id !== item.id ||
                                    d.mode !== 'move'
                                  )
                                    return;
                                  e.stopPropagation();
                                  const dxPx = e.clientX - d.startClientX;
                                  const dyPx = e.clientY - d.startClientY;
                                  const svgDx = dxPx * (textOverlayMetrics.viewBoxW / d.rectW);
                                  const svgDy = dyPx * (textOverlayMetrics.viewBoxH / d.rectH);
                                  const newXPct =
                                    Math.round((d.startXPct + (svgDx / d.bw) * 100) * 10) / 10;
                                  const newYPct =
                                    Math.round((d.startYPct + (svgDy / d.bh) * 100) * 10) / 10;
                                  setCustomTexts((prev) =>
                                    prev.map((t) =>
                                      t.id === d.id ? { ...t, xPct: newXPct, yPct: newYPct } : t
                                    )
                                  );
                                }}
                                onPointerUp={(e) => {
                                  if (eqDragRef.current?.id === item.id) {
                                    e.stopPropagation();
                                    eqDragRef.current = null;
                                  }
                                }}
                                onPointerCancel={() => {
                                  eqDragRef.current = null;
                                }}
                                title={pick('Arraste para mover o texto na equação', 'Drag to move text on equation')}
                                style={{
                                  left: `${leftPct}%`,
                                  top: `${topPct}%`,
                                  width: `${estW}px`,
                                  height: `${estH}px`,
                                  transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                                }}
                                className={`absolute pointer-events-auto cursor-move rounded transition-colors ${
                                  isSel
                                    ? 'border border-dashed border-blue-600 bg-blue-500/5'
                                    : 'hover:border hover:border-dashed hover:border-blue-400/70'
                                }`}
                              >
                                {isSel && textAppearance.showPoint && (
                                  <div
                                    data-testid="eq-canvas-rotate-handle"
                                    title={pick('Arraste para rodar o texto', 'Drag to rotate text')}
                                    onPointerDown={(e) => {
                                      if (e.button !== 0) return;
                                      e.stopPropagation();
                                      const boxEl = eqPreviewBoxRef.current;
                                      if (!boxEl) return;
                                      const rect = boxEl.getBoundingClientRect();
                                      e.currentTarget.setPointerCapture?.(e.pointerId);
                                      eqDragRef.current = {
                                        kind: 'text',
                                        id: item.id,
                                        mode: 'rotate',
                                        startClientX: e.clientX,
                                        startClientY: e.clientY,
                                        startXPct: item.xPct,
                                        startYPct: item.yPct,
                                        rectW: rect.width,
                                        rectH: rect.height,
                                        bw: metric.bw,
                                        bh: metric.bh,
                                        centerClientX: rect.left + (leftPct / 100) * rect.width,
                                        centerClientY: rect.top + (topPct / 100) * rect.height,
                                      };
                                    }}
                                    onPointerMove={(e) => {
                                      const d = eqDragRef.current;
                                      if (
                                        !d ||
                                        d.kind !== 'text' ||
                                        d.id !== item.id ||
                                        d.mode !== 'rotate'
                                      )
                                        return;
                                      e.stopPropagation();
                                      let deg = Math.round(
                                        (Math.atan2(
                                          e.clientY - d.centerClientY,
                                          e.clientX - d.centerClientX
                                        ) *
                                          180) /
                                          Math.PI +
                                          90
                                      );
                                      while (deg > 180) deg -= 360;
                                      while (deg < -180) deg += 360;
                                      setCustomTexts((prev) =>
                                        prev.map((t) =>
                                          t.id === d.id ? { ...t, rotation: deg } : t
                                        )
                                      );
                                    }}
                                    onPointerUp={(e) => {
                                      if (eqDragRef.current?.id === item.id) {
                                        e.stopPropagation();
                                        eqDragRef.current = null;
                                      }
                                    }}
                                    onPointerCancel={() => {
                                      eqDragRef.current = null;
                                    }}
                                    className="absolute -top-5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow cursor-grab active:cursor-grabbing"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Options Row (Display Mode, Fraction Size & Numbering) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block font-medium mb-1" htmlFor="equation-display-mode">
                {pick('Modo de Exibição', 'Display Mode')}
              </label>
              <select
                id="equation-display-mode"
                value={displayMode ? 'block' : 'inline'}
                onChange={(e) => setDisplayMode(e.target.value === 'block')}
                className="w-full px-2.5 py-1.5 rounded border text-xs"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <option value="block">{pick('Bloco Centrado (Display)', 'Centered Block (Display)')}</option>
                <option value="inline">{pick('Em Linha no Parágrafo (Inline)', 'Inline in Paragraph')}</option>
              </select>
            </div>

            <div className="sm:col-span-5">
              <label className="block font-medium mb-1" htmlFor="equation-fraction-size">
                {pick('Tamanho das frações (numerador e denominador)', 'Fraction size (numerator and denominator)')}
              </label>
              <div
                id="equation-fraction-size"
                role="group"
                aria-label={pick('Tamanho das frações', 'Fraction size')}
                className="grid grid-cols-2 rounded border p-0.5 gap-0.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  data-fraction-option="reduced"
                  aria-pressed={fractionSize === 'reduced'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setFractionSize('reduced');
                    focusCanvas();
                  }}
                  className="px-2 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: fractionSize === 'reduced' ? 'var(--accent-ink)' : 'transparent',
                    color: fractionSize === 'reduced' ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  {pick('Tamanho reduzido', 'Reduced size')}
                </button>
                <button
                  type="button"
                  data-fraction-option="normal"
                  aria-pressed={fractionSize === 'normal'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setFractionSize('normal');
                    focusCanvas();
                  }}
                  className="px-2 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: fractionSize === 'normal' ? 'var(--accent-ink)' : 'transparent',
                    color: fractionSize === 'normal' ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  {pick('Igual ao número solto', 'Same as body numbers')}
                </button>
              </div>
            </div>

            <div className="sm:col-span-3">
              {displayMode && (
                <>
                  <label className="block font-medium mb-1" htmlFor="equation-number-label">
                    {pick('Numeração (opcional)', 'Numbering (optional)')}
                  </label>
                  <input
                    id="equation-number-label"
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="(1)"
                    className="w-full px-2.5 py-1.5 rounded border text-xs font-mono"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-4 sm:px-5 py-2.5 border-t flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="text-[11px] text-[var(--text-subtle)] hidden lg:inline">
            {pick('Dica: prima', 'Tip: press')}{' '}
            <kbd className="font-mono px-1 py-0.5 rounded border border-[var(--border-hairline)]">Ctrl+Enter</kbd>{' '}
            {pick('para inserir rapidamente', 'to insert quickly')}
          </span>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <ExportActionButtons
              onExportSvg={handleExportEquationSvg}
              onExportPng={handleExportEquationPng}
            />
            <span
              aria-hidden="true"
              className="hidden sm:block w-px h-5 mx-0.5"
              style={{ backgroundColor: 'var(--border-hairline)' }}
            />
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {pick('Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => onInsert(buildCurrentSpec(), rendered.dataUrl)}
              className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              {initialSpec
                ? pick('Atualizar Equação', 'Update Equation')
                : pick('Inserir Equação no Texto', 'Insert Equation in Text')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
