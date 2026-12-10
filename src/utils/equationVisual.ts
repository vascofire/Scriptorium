export type VisualBlockKind = 'fraction' | 'radical' | 'nary' | 'limit' | 'script' | 'matrix';

export type NaryOperatorKind = 'sum' | 'prod' | 'int' | 'oint';
export type MatrixEnvKind = 'pmatrix' | 'bmatrix' | 'vmatrix' | 'matrix' | 'cases';

export interface FractionBlockState {
  kind: 'fraction';
  numerator: string;
  denominator: string;
}

export interface RadicalBlockState {
  kind: 'radical';
  index: string;
  radicand: string;
}

export interface NaryBlockState {
  kind: 'nary';
  op: NaryOperatorKind;
  lower: string;
  upper: string;
  body: string;
}

export interface LimitBlockState {
  kind: 'limit';
  variable: string;
  target: string;
  body: string;
}

export interface ScriptBlockState {
  kind: 'script';
  base: string;
  sub: string;
  sup: string;
}

export interface MatrixBlockState {
  kind: 'matrix';
  env: MatrixEnvKind;
  rows: string[][];
}

export type VisualBlockState =
  | FractionBlockState
  | RadicalBlockState
  | NaryBlockState
  | LimitBlockState
  | ScriptBlockState
  | MatrixBlockState;

export function createDefaultVisualBlock(kind: VisualBlockKind): VisualBlockState {
  switch (kind) {
    case 'fraction':
      return { kind: 'fraction', numerator: 'a + b', denominator: 'n' };
    case 'radical':
      return { kind: 'radical', index: '', radicand: 'x^2 + y^2' };
    case 'nary':
      return { kind: 'nary', op: 'sum', lower: 'i=1', upper: 'n', body: 'x_i' };
    case 'limit':
      return { kind: 'limit', variable: 'x', target: '\\infty', body: '\\frac{1}{x}' };
    case 'script':
      return { kind: 'script', base: 'x', sub: 'i', sup: '2' };
    case 'matrix':
      return {
        kind: 'matrix',
        env: 'pmatrix',
        rows: [
          ['a', 'b'],
          ['c', 'd'],
        ],
      };
  }
}

export function resizeMatrixRows(
  rows: string[][],
  targetRows: number,
  targetCols: number
): string[][] {
  const safeR = Math.max(1, Math.min(6, Math.round(targetRows)));
  const safeC = Math.max(1, Math.min(6, Math.round(targetCols)));
  const next: string[][] = [];
  for (let r = 0; r < safeR; r++) {
    const existingRow = rows[r] || [];
    const nextRow: string[] = [];
    for (let c = 0; c < safeC; c++) {
      nextRow.push(existingRow[c] !== undefined ? existingRow[c] : '0');
    }
    next.push(nextRow);
  }
  return next;
}

export function composeVisualBlockLatex(block: VisualBlockState): string {
  switch (block.kind) {
    case 'fraction': {
      const num = block.numerator.trim() || 'a';
      const den = block.denominator.trim() || 'b';
      return `\\frac{${num}}{${den}}`;
    }
    case 'radical': {
      const rad = block.radicand.trim() || 'x';
      const idx = block.index.trim();
      return idx ? `\\sqrt[${idx}]{${rad}}` : `\\sqrt{${rad}}`;
    }
    case 'nary': {
      const low = block.lower.trim();
      const up = block.upper.trim();
      const body = block.body.trim();
      const subPart = low ? `_{${low}}` : '';
      const supPart = up ? `^{${up}}` : '';
      return `\\${block.op}${subPart}${supPart}${body ? ` ${body}` : ''}`;
    }
    case 'limit': {
      const v = block.variable.trim() || 'x';
      const t = block.target.trim() || '\\infty';
      const body = block.body.trim() || 'f(x)';
      return `\\lim_{${v} \\to ${t}} ${body}`;
    }
    case 'script': {
      const base = block.base.trim() || 'x';
      const sub = block.sub.trim();
      const sup = block.sup.trim();
      const wrapBase = base.length > 1 && !base.startsWith('{') && !base.startsWith('\\') ? `{${base}}` : base;
      return `${wrapBase}${sub ? `_{${sub}}` : ''}${sup ? `^{${sup}}` : ''}`;
    }
    case 'matrix': {
      const rows = block.rows.length > 0 ? block.rows : [['a', 'b'], ['c', 'd']];
      const renderedRows = rows.map((row) =>
        row.map((cell) => cell.trim() || (block.env === 'cases' ? '' : '0')).join(' & ')
      );
      return `\\begin{${block.env}} ${renderedRows.join(' \\\\ ')} \\end{${block.env}}`;
    }
  }
}

function readBalancedBraces(src: string, idx: number): { content: string; nextIdx: number } | null {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (i >= src.length) return null;
  if (src[i] !== '{') {
    if (src[i] === '\\') {
      const m = /^(\\[A-Za-z]+)/.exec(src.slice(i));
      if (m) return { content: m[1], nextIdx: i + m[1].length };
    }
    return { content: src[i], nextIdx: i + 1 };
  }
  let depth = 0;
  const start = i + 1;
  while (i < src.length) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return { content: src.slice(start, i), nextIdx: i + 1 };
    }
    i++;
  }
  return null;
}

/**
 * Tenta detetar a estrutura visual dominante de uma expressão LaTeX existente
 * para pré-preencher o Construtor Visual ao abrir uma equação existente para edição.
 */
export function parseLatexToVisualBlock(latex: string): VisualBlockState | null {
  const s = (latex || '').trim();
  if (!s) return null;

  // 1. Matrix / Cases environment covering the entire formula
  const envMatch = /^\\begin\{(pmatrix|bmatrix|vmatrix|matrix|cases)\}([\s\S]*)\\end\{\1\}$/.exec(s);
  if (envMatch) {
    const env = envMatch[1] as MatrixEnvKind;
    const body = envMatch[2].trim();
    const rawRows = body
      .split(/\\\\/)
      .map((r) => r.trim())
      .filter((r) => r.length > 0);
    const parsedRows = rawRows.map((r) => r.split('&').map((c) => c.trim()));
    if (parsedRows.length > 0) {
      const maxCols = env === 'cases' ? 2 : Math.max(1, ...parsedRows.map((r) => r.length));
      const normalized = parsedRows.map((r) => {
        const padded = [...r];
        while (padded.length < maxCols) padded.push('');
        return padded;
      });
      return { kind: 'matrix', env, rows: normalized };
    }
  }

  // 2. Top-level \frac{num}{den}
  if (s.startsWith('\\frac')) {
    const num = readBalancedBraces(s, 5);
    const den = num ? readBalancedBraces(s, num.nextIdx) : null;
    if (num && den && den.nextIdx === s.length) {
      return { kind: 'fraction', numerator: num.content.trim(), denominator: den.content.trim() };
    }
  }

  // 3. Top-level \sqrt[n]{x} or \sqrt{x}
  if (s.startsWith('\\sqrt')) {
    let cursor = 5;
    let index = '';
    while (cursor < s.length && /\s/.test(s[cursor])) cursor++;
    if (s[cursor] === '[') {
      const close = s.indexOf(']', cursor + 1);
      if (close > cursor) {
        index = s.slice(cursor + 1, close).trim();
        cursor = close + 1;
      }
    }
    const rad = readBalancedBraces(s, cursor);
    if (rad && rad.nextIdx === s.length) {
      return { kind: 'radical', index, radicand: rad.content.trim() };
    }
  }

  // 4. Top-level \lim_{v \to t} body
  if (s.startsWith('\\lim')) {
    let cursor = 4;
    while (cursor < s.length && /\s/.test(s[cursor])) cursor++;
    if (s[cursor] === '_') {
      const sub = readBalancedBraces(s, cursor + 1);
      if (sub) {
        const arrowParts = sub.content.split(/\\to|\\rightarrow/);
        const variable = (arrowParts[0] || 'x').trim();
        const target = (arrowParts[1] || '\\infty').trim();
        const body = s.slice(sub.nextIdx).trim();
        return { kind: 'limit', variable, target, body };
      }
    }
  }

  // 5. Top-level \sum / \prod / \int / \oint
  const naryMatch = /^\\(sum|prod|int|oint)\b/.exec(s);
  if (naryMatch) {
    const op = naryMatch[1] as NaryOperatorKind;
    let cursor = naryMatch[0].length;
    let lower = '';
    let upper = '';
    for (let pass = 0; pass < 2; pass++) {
      while (cursor < s.length && /\s/.test(s[cursor])) cursor++;
      if (s[cursor] === '_') {
        const g = readBalancedBraces(s, cursor + 1);
        if (g) {
          lower = g.content.trim();
          cursor = g.nextIdx;
        }
      } else if (s[cursor] === '^') {
        const g = readBalancedBraces(s, cursor + 1);
        if (g) {
          upper = g.content.trim();
          cursor = g.nextIdx;
        }
      }
    }
    const body = s.slice(cursor).trim();
    return { kind: 'nary', op, lower, upper, body };
  }

  return null;
}

export function insertSnippetAtCursor(
  source: string,
  selStart: number,
  selEnd: number,
  snippet: string
): { nextLatex: string; nextCursor: number } {
  const safeStart = Math.max(0, Math.min(source.length, selStart));
  const safeEnd = Math.max(safeStart, Math.min(source.length, selEnd));
  const before = source.slice(0, safeStart);
  const after = source.slice(safeEnd);

  const needsLeadingSpace =
    before.length > 0 && !/[\s{([]$/.test(before) && !/^[\s_^)]/.test(snippet);
  const lead = needsLeadingSpace ? ' ' : '';
  const inserted = `${lead}${snippet}`;
  const nextLatex = `${before}${inserted}${after}`;
  const nextCursor = safeStart + inserted.length;
  return { nextLatex, nextCursor };
}
