import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Columns,
  Minus,
  Plus,
  Rows,
  Sigma,
  X,
} from 'lucide-react';
import type { EquationSpec } from '../types/editor';
import {
  cloneAstRow,
  deleteSelectedRange,
  extractPrecedingCommandHint,
  findSymbolByCommand,
  getActiveMatrixContext,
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
import { checkLatexOmmlSupport } from '../utils/mathOmml';
import { renderLatexToSvg } from '../utils/mathSvg';
import { EquationRibbon } from './equation/EquationRibbon';
import { MathAstRenderer } from './equation/MathAstRenderer';

interface EquationModalProps {
  open: boolean;
  initialSpec: EquationSpec | null;
  onClose: () => void;
  onInsert: (spec: EquationSpec, svgDataUrl: string) => void;
}

interface HistorySnapshot {
  ast: MathRow;
  cursor: AstCursor;
}

const DEFAULT_EQUATION_LATEX = '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i';

const STRUCTURE_AUTOCOMPLETE = [
  { cmd: '\\frac', label: 'a/b Fração' },
  { cmd: '\\sqrt', label: '√x Raiz quadrada' },
  { cmd: '\\nroot', label: 'ⁿ√x Raiz de índice n' },
  { cmd: '\\sum', label: '∑ Somatório' },
  { cmd: '\\int', label: '∫ Integral' },
  { cmd: '\\prod', label: '∏ Produtório' },
  { cmd: '\\lim', label: 'lim Limite' },
  { cmd: '\\matrix', label: '[M] Matriz 2×2' },
  { cmd: '\\cases', label: '{ Sistema por partes' },
  { cmd: '\\vec', label: 'v⃗ Vetor' },
  { cmd: '\\hat', label: 'x̂ Chapéu' },
  { cmd: '\\bar', label: 'x̄ Barra / Média' },
  { cmd: '\\binom', label: 'Binómio (n k)' },
  { cmd: '\\text', label: 'Texto normal' },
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
  onClose,
  onInsert,
}) => {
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
  const [showLatexDrawer, setShowLatexDrawer] = useState(false);

  const [displayMode, setDisplayMode] = useState(initialSpec?.displayMode ?? true);
  const [label, setLabel] = useState(initialSpec?.label ?? '(1)');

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
    setAst(parsed);
    setCursor(getInitialCursorForAst(parsed));
    setSelection(null);
    setUndoStack([]);
    setRedoStack([]);
    setRawLatexOverride(null);
    setDisplayMode(initialSpec?.displayMode ?? true);
    setLabel(initialSpec?.label ?? '(1)');
    setCanvasFocused(true);
    const t = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(t);
  }, [open, initialSpec]);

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

  const rendered = useMemo(
    () => renderLatexToSvg(effectiveLatex || 'x', displayMode),
    [effectiveLatex, displayMode]
  );
  const ommlStatus = useMemo(
    () => checkLatexOmmlSupport(effectiveLatex),
    [effectiveLatex]
  );

  const matrixContext = useMemo(() => getActiveMatrixContext(ast, cursor), [ast, cursor]);
  const commandHint = useMemo(() => extractPrecedingCommandHint(ast, cursor), [ast, cursor]);

  const matchingHints = useMemo(() => {
    if (!commandHint) return [];
    const q = commandHint.toLowerCase();
    const out: { cmd: string; preview: string; label: string }[] = [];
    for (const st of STRUCTURE_AUTOCOMPLETE) {
      if (st.cmd.toLowerCase().startsWith(q)) {
        out.push({ cmd: st.cmd, preview: st.label.split(' ')[0], label: st.label });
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
        out.push({ cmd: fCmd, preview: fn, label: `Função ${fn}` });
      }
    }
    return out.slice(0, 6);
  }, [commandHint]);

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

  const handleApplyPresetLatex = (tplLatex: string) => {
    const parsed = parseLatexToAst(tplLatex);
    commitEdit(parsed, { path: [], offset: parsed.length }, null);
    focusCanvas();
  };

  const handleClear = () => {
    commitEdit([], { path: [], offset: 0 }, null);
    focusCanvas();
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
    const replacedRoot = ast;
    // Build intermediate AST containing the full \cmd letters then resolve it
    const withCmd = insertNodesAtCursor(
      replacedRoot,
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

  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const mod = e.ctrlKey || e.metaKey;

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
      if (matrixContext) {
        const res = mutateActiveMatrix(ast, cursor, matrixContext, 'add-row');
        commitEdit(res.root, res.cursor, res.selection);
        return;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Editor Visual de Equações"
    >
      <div
        className="w-full max-w-5xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 sm:px-5 py-3 border-b"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sigma className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
            <h2 className="font-editorial-display text-sm sm:text-base font-semibold truncate">
              Editor Visual de Equações
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor de equações"
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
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
          onInsertPresetLatex={handleApplyPresetLatex}
        />

        {/* Scrollable Workspace */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs flex-1">
          {/* Interactive Visual Equation Sheet (Focal Hero Stage) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-subtle)]">
              <span>
                Clique em qualquer parte da fórmula para editar ou use{' '}
                <code className="font-mono px-1 py-0.5 rounded bg-[var(--bg-elevated)]">/</code>{' '}
                <code className="font-mono px-1 py-0.5 rounded bg-[var(--bg-elevated)]">^</code>{' '}
                <code className="font-mono px-1 py-0.5 rounded bg-[var(--bg-elevated)]">_</code>{' '}
                <code className="font-mono px-1 py-0.5 rounded bg-[var(--bg-elevated)]">\comando + Espaço</code>
              </span>
              <span
                className="inline-flex items-center gap-1 font-medium"
                style={{
                  color: ommlStatus.supported ? 'var(--ok-ink, #047857)' : 'var(--warn-ink, #B45309)',
                }}
              >
                {ommlStatus.supported && <Check className="w-3 h-3" />}
                {ommlStatus.supported
                  ? 'OMML nativo editável no Word (.DOCX)'
                  : 'Imagem vetorial/PNG no Word (.DOCX)'}
              </span>
            </div>

            <div
              data-testid="visual-equation-canvas"
              onMouseDown={(e) => {
                // Click on empty background of paper places cursor at end of root row
                if (e.target === e.currentTarget) {
                  e.preventDefault();
                  setSelection(null);
                  setCursor({ path: [], offset: ast.length });
                }
                focusCanvas();
              }}
              className={`relative rounded-xl border bg-white px-5 py-8 sm:py-10 min-h-[144px] flex items-center justify-between cursor-text transition-shadow overflow-x-auto ${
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
                aria-label="Campo de digitação visual da equação"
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
                  Atalho (<kbd className="font-mono">Espaço</kbd> ou <kbd className="font-mono">Tab</kbd>):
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

            {/* Contextual Matrix Editing Bar (appears smoothly whenever cursor is inside a matrix/cases) */}
            {matrixContext && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-[11px]"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent-ink)',
                }}
              >
                <span className="font-semibold text-[var(--accent-ink)]">
                  Matriz ({matrixContext.rowCount}×{matrixContext.colCount}) · L{matrixContext.activeRow + 1}C{matrixContext.activeCol + 1}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Adicionar linha à matriz"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const res = mutateActiveMatrix(ast, cursor, matrixContext, 'add-row');
                      commitEdit(res.root, res.cursor);
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 hover:border-blue-500"
                  >
                    <Rows className="w-3 h-3" />
                    <Plus className="w-3 h-3" /> Linha
                  </button>
                  <button
                    type="button"
                    aria-label="Remover linha da matriz"
                    disabled={matrixContext.rowCount <= 1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const res = mutateActiveMatrix(ast, cursor, matrixContext, 'del-row');
                      commitEdit(res.root, res.cursor);
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 disabled:opacity-40"
                  >
                    <Minus className="w-3 h-3" /> Linha
                  </button>
                  {matrixContext.env !== 'cases' && (
                    <>
                      <button
                        type="button"
                        aria-label="Adicionar coluna à matriz"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const res = mutateActiveMatrix(ast, cursor, matrixContext, 'add-col');
                          commitEdit(res.root, res.cursor);
                          focusCanvas();
                        }}
                        className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 hover:border-blue-500"
                      >
                        <Columns className="w-3 h-3" />
                        <Plus className="w-3 h-3" /> Coluna
                      </button>
                      <button
                        type="button"
                        aria-label="Remover coluna da matriz"
                        disabled={matrixContext.colCount <= 1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          const res = mutateActiveMatrix(ast, cursor, matrixContext, 'del-col');
                          commitEdit(res.root, res.cursor);
                          focusCanvas();
                        }}
                        className="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer bg-white text-slate-900 border-slate-200 disabled:opacity-40"
                      >
                        <Minus className="w-3 h-3" /> Coluna
                      </button>
                    </>
                  )}
                  <select
                    value={matrixContext.env}
                    aria-label="Alterar delimitador da matriz"
                    onChange={(e) => {
                      const res = mutateActiveMatrix(ast, cursor, matrixContext, {
                        env: e.target.value as MatrixEnvKind,
                      });
                      commitEdit(res.root, res.cursor);
                      focusCanvas();
                    }}
                    className="px-2 py-1 rounded border bg-white text-slate-900 border-slate-200"
                  >
                    <option value="pmatrix">( )</option>
                    <option value="bmatrix">[ ]</option>
                    <option value="vmatrix">| |</option>
                    <option value="Bmatrix">{'{ }'}</option>
                    <option value="cases">{'{ Sistema'}</option>
                    <option value="matrix">Sem borda</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Options Row (Display Mode, Numbering, Collapsible LaTeX toggle) */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
            <div className="sm:col-span-5">
              <label className="block font-medium mb-1">Modo de Exibição</label>
              <select
                value={displayMode ? 'block' : 'inline'}
                onChange={(e) => setDisplayMode(e.target.value === 'block')}
                className="w-full px-2.5 py-1.5 rounded border text-xs"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <option value="block">Bloco Centrado (Display)</option>
                <option value="inline">Em Linha no Parágrafo (Inline)</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              {displayMode && (
                <>
                  <label className="block font-medium mb-1">Numeração (opcional)</label>
                  <input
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

            <div className="sm:col-span-4 flex justify-start sm:justify-end">
              <button
                type="button"
                aria-expanded={showLatexDrawer}
                onClick={() => setShowLatexDrawer((v) => !v)}
                className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent-ink)] whitespace-nowrap"
                style={{
                  backgroundColor: showLatexDrawer ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: showLatexDrawer ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: showLatexDrawer ? 'var(--accent-ink)' : 'var(--text-ink)',
                }}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{showLatexDrawer ? 'Ocultar Código LaTeX' : 'Ver / Colar Código LaTeX'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Two-Way LaTeX Source + MathJax Parity Drawer */}
          {showLatexDrawer && (
            <div
              className="p-3 rounded-lg border space-y-2.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="font-medium text-xs" htmlFor="equation-raw-latex">
                  Expressão LaTeX (sincronização bidirecional)
                </label>
                {rendered.error && (
                  <span className="text-[11px] text-[var(--danger-ink)]">{rendered.error}</span>
                )}
              </div>
              <textarea
                id="equation-raw-latex"
                rows={2}
                value={effectiveLatex}
                onChange={(e) => handleRawLatexChange(e.target.value)}
                className="w-full p-2 rounded border font-code text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
              <div className="flex items-center gap-3 pt-1">
                <span className="text-[11px] text-[var(--text-subtle)] shrink-0">Saída MathJax:</span>
                <div className="flex-1 px-3 py-2 rounded border bg-white flex justify-center overflow-x-auto" style={{ borderColor: 'var(--border-hairline)' }}>
                  <img src={rendered.dataUrl} alt={effectiveLatex} className="max-h-16" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-4 sm:px-5 py-3 border-t flex justify-end gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() =>
              onInsert({ latex: effectiveLatex || 'x', displayMode, label }, rendered.dataUrl)
            }
            className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {initialSpec ? 'Atualizar Equação' : 'Inserir Equação no Texto'}
          </button>
        </div>
      </div>
    </div>
  );
};
