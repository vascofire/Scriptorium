import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exitCurrentStructure,
  findNextEmptySlotCursor,
  getActiveMatrixContext,
  getCursorBreadcrumb,
  handleKeyBackspace,
  handleTypedCharacter,
  insertStructureAtCursor,
  moveCursorLeft,
  moveCursorRight,
  moveCursorTab,
  moveCursorVertical,
  mutateActiveMatrix,
  parseLatexToAst,
  serializeAstToLatex,
  type AstCursor,
  type MathRow,
} from './mathAst';
import { checkLatexOmmlSupport } from './mathOmml';

function typeString(initial: string, seq: string): { root: MathRow; cursor: AstCursor } {
  let root = parseLatexToAst(initial);
  let cursor: AstCursor = { path: [], offset: root.length };
  for (const ch of seq) {
    const res = handleTypedCharacter(root, cursor, null, ch);
    root = res.root;
    cursor = res.cursor;
  }
  return { root, cursor };
}

test('parseLatexToAst and serializeAstToLatex round-trip complex academic equations cleanly', () => {
  const formulas = [
    '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i',
    'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    '\\lim_{x \\to \\infty} \\frac{1}{x} = 0',
    '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
    '\\begin{cases} x^2 & \\text{se } x \\geq 0 \\\\ -x & \\text{se } x < 0 \\end{cases}',
  ];

  for (const src of formulas) {
    const ast = parseLatexToAst(src);
    assert.ok(ast.length > 0, `Expected non-empty AST for ${src}`);
    assert.equal(
      ast.some((n) => n.type === 'raw'),
      false,
      `Did not expect raw fallback nodes in "${src}"`
    );
    const out = serializeAstToLatex(ast);
    assert.ok(out.length > 0);
    const omml = checkLatexOmmlSupport(out);
    assert.equal(omml.supported, true, `Expected native OMML support for "${out}"`);
  }

  const meanAst = parseLatexToAst('\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i');
  const sumNode = meanAst.find((n) => n.type === 'nary');
  assert.ok(sumNode && sumNode.type === 'nary' && sumNode.op === 'sum');
  assert.ok(sumNode.lower && sumNode.upper);

  const limAst = parseLatexToAst('\\lim_{x \\to \\infty} \\frac{1}{x} = 0');
  assert.ok(limAst.some((n) => n.type === 'limit'));
});

test('Word UnicodeMath typing shortcuts convert /, ^, _, and \\command + Space live on the canvas', () => {
  // Type "x/2" -> stacked fraction \frac{x}{2}, then right-arrow out, then "+ \alpha ^2"
  let root = parseLatexToAst('');
  let cursor: AstCursor = { path: [], offset: 0 };

  for (const ch of 'x/2') {
    const res = handleTypedCharacter(root, cursor, null, ch);
    root = res.root;
    cursor = res.cursor;
  }
  assert.equal(serializeAstToLatex(root), '\\frac{x}{2}');
  assert.equal(cursor.path.length, 1);
  assert.equal(cursor.path[0].slot, 'den');

  // ArrowRight exits denominator back to root row
  cursor = moveCursorRight(root, cursor);
  assert.equal(cursor.path.length, 0);

  // Type "+\\alpha ^2"
  for (const ch of '+\\alpha ^2') {
    const res = handleTypedCharacter(root, cursor, null, ch);
    root = res.root;
    cursor = res.cursor;
  }
  assert.equal(serializeAstToLatex(root), '\\frac{x}{2} + \\alpha^{2}');
});

test('Backspace inside empty structure slot cleanly unwraps fraction without losing numerator', () => {
  const { root, cursor } = typeString('', 'ab/');
  assert.equal(root[0].type, 'frac');
  assert.equal(cursor.path[0].slot, 'den');
  assert.equal(cursor.offset, 0);

  const unwrapped = handleKeyBackspace(root, cursor, null);
  assert.equal(unwrapped.cursor.path.length, 0);
  assert.equal(serializeAstToLatex(unwrapped.root), 'ab');
});

test('ArrowUp/ArrowDown, ArrowLeft/Right, and Tab navigate seamlessly through fractions and matrices', () => {
  const ast = parseLatexToAst('\\frac{a}{b} + \\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}');
  let cursor: AstCursor = { path: [], offset: 0 };

  // Enter frac.num via ArrowRight
  cursor = moveCursorRight(ast, cursor);
  assert.equal(cursor.path[0].slot, 'num');

  // ArrowDown jumps directly into frac.den
  cursor = moveCursorVertical(ast, cursor, 'down');
  assert.equal(cursor.path[0].slot, 'den');

  // ArrowUp jumps back to frac.num
  cursor = moveCursorVertical(ast, cursor, 'up');
  assert.equal(cursor.path[0].slot, 'num');

  // Tab advances to den -> root -> matrix cells
  cursor = moveCursorTab(ast, cursor, false);
  assert.equal(cursor.path[0].slot, 'den');

  // Step into matrix cell (0,0) via Tab
  cursor = moveCursorTab(ast, cursor, false);
  assert.equal(cursor.path[0].slot, 'cell:0:0');

  // ArrowDown inside matrix moves from cell (0,0) to cell (1,0)
  cursor = moveCursorVertical(ast, cursor, 'down');
  assert.equal(cursor.path[0].slot, 'cell:1:0');

  // ArrowLeft from start of (1,0) steps back to (0,1)
  cursor = { path: cursor.path, offset: 0 };
  cursor = moveCursorLeft(ast, cursor);
  assert.equal(cursor.path[0].slot, 'cell:0:1');
});

test('Selection wrapping wraps highlighted expression into fraction or sqrt, and contextual matrix mutation works', () => {
  const root = parseLatexToAst('a + b');
  const wrapped = insertStructureAtCursor(
    root,
    { path: [], offset: 3 },
    { path: [], start: 0, end: 3 },
    { kind: 'frac' }
  );
  assert.equal(serializeAstToLatex(wrapped.root), '\\frac{a + b}{\\square}');
  assert.equal(wrapped.cursor.path[0].slot, 'den');

  // Insert 2x2 matrix and add a row & col contextually
  const matRes = insertStructureAtCursor([], { path: [], offset: 0 }, null, {
    kind: 'matrix',
    env: 'pmatrix',
    rows: 2,
    cols: 2,
  });
  const ctx1 = getActiveMatrixContext(matRes.root, matRes.cursor);
  assert.ok(ctx1);
  assert.equal(ctx1.rowCount, 2);
  assert.equal(ctx1.colCount, 2);

  const addedRow = mutateActiveMatrix(matRes.root, matRes.cursor, ctx1, 'add-row');
  const ctx2 = getActiveMatrixContext(addedRow.root, addedRow.cursor);
  assert.ok(ctx2);
  assert.equal(ctx2.rowCount, 3);

  const changedEnv = mutateActiveMatrix(addedRow.root, addedRow.cursor, ctx2, { env: 'bmatrix' });
  const matLatex = serializeAstToLatex(changedEnv.root);
  assert.match(matLatex, /^\\begin\{bmatrix\}/);
  assert.equal(checkLatexOmmlSupport(matLatex).supported, true);

  const reparsed = parseLatexToAst(matLatex);
  assert.equal(reparsed.length, 1);
  assert.equal(reparsed[0].type, 'matrix');
  if (reparsed[0].type === 'matrix') {
    assert.equal(reparsed[0].rows.length, 3);
    assert.equal(reparsed[0].rows[1][0].length, 0);
  }
});

test('Word AutoCorrect ligatures, delimiter selection wrap, and extended structures round-trip with OMML', () => {
  const { root } = typeString('', 'x>=0!=y->z+-1');
  assert.equal(serializeAstToLatex(root), 'x \\geq 0 \\neq y \\to z \\pm 1');

  const wrappedParens = handleTypedCharacter(
    parseLatexToAst('a+b'),
    { path: [], offset: 3 },
    { path: [], start: 0, end: 3 },
    '('
  );
  assert.equal(serializeAstToLatex(wrappedParens.root), '\\left( a + b \\right)');

  const extendedFormulas = [
    '\\iiint_{V} \\mathbf{F} \\cdot dV',
    '\\coprod_{i=1}^{n} A_i',
    '\\left\\lfloor x \\right\\rfloor + \\left\\lceil y \\right\\rceil',
    '\\overbrace{a + b} + \\underbrace{c + d}',
    '\\begin{aligned} y &= x^2 + 1 \\\\ z &= \\mathcal{L}(y) \\end{aligned}',
  ];

  for (const src of extendedFormulas) {
    const ast = parseLatexToAst(src);
    assert.equal(
      ast.some((n) => n.type === 'raw'),
      false,
      `Expected clean AST without raw fallback for "${src}"`
    );
    const out = serializeAstToLatex(ast);
    assert.equal(checkLatexOmmlSupport(out).supported, true, `Expected OMML support for "${out}"`);
  }
});

test('Breadcrumb, findNextEmptySlotCursor, and exitCurrentStructure aid click-based equation navigation', () => {
  const ast = parseLatexToAst('\\frac{a}{\\square} + \\sqrt{\\square}');
  const firstEmpty = findNextEmptySlotCursor(ast, { path: [], offset: 0 });
  assert.ok(firstEmpty);
  assert.equal(firstEmpty.path[0].slot, 'den');

  const crumbs = getCursorBreadcrumb(ast, firstEmpty);
  assert.equal(crumbs.length, 2);
  assert.equal(crumbs[0].label, 'Equação');
  assert.equal(crumbs[1].label, 'Fração › Denominador');

  const crumbsEn = getCursorBreadcrumb(ast, firstEmpty, 'en');
  assert.equal(crumbsEn[0].label, 'Equation');
  assert.equal(crumbsEn[1].label, 'Fraction › Denominator');

  const secondEmpty = findNextEmptySlotCursor(ast, firstEmpty);
  assert.ok(secondEmpty);
  assert.equal(secondEmpty.path[0].slot, 'body');

  const exited = exitCurrentStructure(ast, secondEmpty);
  assert.equal(exited.path.length, 0);
  assert.equal(exited.offset, ast.length);
});

test('Spacebar inserts natural mathematical spaces and explicit spacing macros round-trip with OMML', () => {
  const { root } = typeString('', 'a b');
  assert.equal(root.some((n) => n.type === 'space' && n.kind === 'space'), true);
  assert.equal(serializeAstToLatex(root), 'a\\ b');

  // Trailing space preserves escaped space '\ ' instead of corrupting to trailing backslash
  const trailing = typeString('', 'x ');
  assert.equal(serializeAstToLatex(trailing.root), 'x\\ ');

  const spacedFormulas = [
    'x\\ y',
    'f(x)\\,dx',
    'a\\;b',
    'x = 2\\quad y = 3',
    'P(A)\\qquad Q(B)',
  ];
  for (const src of spacedFormulas) {
    const ast = parseLatexToAst(src);
    assert.equal(ast.some((n) => n.type === 'space'), true, `Expected space node in "${src}"`);
    const out = serializeAstToLatex(ast);
    assert.equal(checkLatexOmmlSupport(out).supported, true, `Expected OMML support for "${out}"`);
  }
});

test('Notebook systems of equations parse as 1 column by default and support adding rows and toggling columns', () => {
  const sysLatex = '\\begin{cases} 2x + y = 5 \\\\ x - 3y = -1 \\end{cases}';
  const sysAst = parseLatexToAst(sysLatex);
  assert.equal(sysAst.length, 1);
  assert.equal(sysAst[0].type, 'matrix');
  if (sysAst[0].type === 'matrix') {
    assert.equal(sysAst[0].env, 'cases');
    assert.equal(sysAst[0].rows.length, 2);
    assert.equal(sysAst[0].rows[0].length, 1);
  }
  assert.equal(serializeAstToLatex(sysAst), sysLatex);

  // \sistema + Space inserts clean 1-column notebook system
  const typed = typeString('', '\\sistema ');
  assert.equal(typed.root[0].type, 'matrix');
  if (typed.root[0].type === 'matrix') {
    assert.equal(typed.root[0].env, 'cases');
    assert.equal(typed.root[0].rows[0].length, 1);
  }

  // Contextual add-row and toggle between 1-col and 2-col cases
  const ctx = getActiveMatrixContext(typed.root, typed.cursor);
  assert.ok(ctx);
  const with3Rows = mutateActiveMatrix(typed.root, typed.cursor, ctx, 'add-row');
  const ctx3 = getActiveMatrixContext(with3Rows.root, with3Rows.cursor)!;
  assert.equal(ctx3.rowCount, 3);
  assert.equal(ctx3.colCount, 1);

  const with2Cols = mutateActiveMatrix(with3Rows.root, with3Rows.cursor, ctx3, 'add-col');
  const ctx2c = getActiveMatrixContext(with2Cols.root, with2Cols.cursor)!;
  assert.equal(ctx2c.colCount, 2);

  const backTo1Col = mutateActiveMatrix(with2Cols.root, with2Cols.cursor, ctx2c, 'del-col');
  const ctx1c = getActiveMatrixContext(backTo1Col.root, backTo1Col.cursor)!;
  assert.equal(ctx1c.colCount, 1);
});


