import type { ChartBuilderSpec } from '../types/editor';

// ============================================================================
// Safe Mathematical Expression Evaluator (No eval / No Function constructor)
// Supports: + - * / ^, unary +/-, parentheses, pi, e, x,
// sin, cos, tan, asin, acos, atan, sqrt, abs, ln, log, exp, floor, ceil
// ============================================================================

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' };

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sqrt',
  'abs',
  'ln',
  'log',
  'exp',
  'floor',
  'ceil',
]);

function tokenizeMath(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = (expr || '').trim();

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d|\./.test(ch)) {
      let numStr = '';
      while (i < s.length && /[\d.]/.test(s[i])) {
        numStr += s[i++];
      }
      const num = Number(numStr);
      if (!Number.isFinite(num)) throw new Error(`Número inválido: ${numStr}`);
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        id += s[i++];
      }
      tokens.push({ type: 'ident', value: id.toLowerCase() });
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Caractere não suportado: "${ch}"`);
  }

  // Insert implicit multiplication (e.g., 2x, 3(x+1), x(x-1), (x)(y), 2sin(x))
  const expanded: Token[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !FUNCTIONS.has(prev.value));
      const curStartsFactor =
        cur.type === 'num' || cur.type === 'ident' || cur.type === 'lparen';
      if (prevEndsValue && curStartsFactor) {
        expanded.push({ type: 'op', value: '*' });
      }
    }
    expanded.push(cur);
  }
  return expanded;
}

export function compileMathExpression(expr: string): (x: number) => number {
  const tokens = tokenizeMath(expr);
  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  const parseExpr = (): ((x: number) => number) => parseAddSub();

  const parseAddSub = (): ((x: number) => number) => {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek() as any).value in { '+': 1, '-': 1 }) {
      const op = (consume() as any).value;
      const right = parseMulDiv();
      const l = left;
      const r = right;
      left = op === '+' ? (x) => l(x) + r(x) : (x) => l(x) - r(x);
    }
    return left;
  };

  const parseMulDiv = (): ((x: number) => number) => {
    let left = parsePow();
    while (peek()?.type === 'op' && (peek() as any).value in { '*': 1, '/': 1 }) {
      const op = (consume() as any).value;
      const right = parsePow();
      const l = left;
      const r = right;
      left = op === '*' ? (x) => l(x) * r(x) : (x) => l(x) / r(x);
    }
    return left;
  };

  const parsePow = (): ((x: number) => number) => {
    const base = parseUnary();
    if (peek()?.type === 'op' && (peek() as any).value === '^') {
      consume();
      const exp = parsePow();
      return (x) => Math.pow(base(x), exp(x));
    }
    return base;
  };

  const parseUnary = (): ((x: number) => number) => {
    if (peek()?.type === 'op' && (peek() as any).value === '-') {
      consume();
      const inner = parseUnary();
      return (x) => -inner(x);
    }
    if (peek()?.type === 'op' && (peek() as any).value === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): ((x: number) => number) => {
    const tok = peek();
    if (!tok) throw new Error('Expressão incompleta');
    if (tok.type === 'num') {
      consume();
      return () => tok.value;
    }
    if (tok.type === 'ident') {
      consume();
      if (tok.value === 'x') return (x) => x;
      if (tok.value === 'pi') return () => Math.PI;
      if (tok.value === 'e') return () => Math.E;
      if (FUNCTIONS.has(tok.value)) {
        if (peek()?.type !== 'lparen') {
          throw new Error(`Esperado "(" após ${tok.value}`);
        }
        consume();
        const arg = parseExpr();
        if (peek()?.type !== 'rparen') {
          throw new Error(`Esperado ")" para fechar ${tok.value}(...)`);
        }
        consume();
        switch (tok.value) {
          case 'sin':
            return (x) => Math.sin(arg(x));
          case 'cos':
            return (x) => Math.cos(arg(x));
          case 'tan':
            return (x) => Math.tan(arg(x));
          case 'asin':
            return (x) => Math.asin(arg(x));
          case 'acos':
            return (x) => Math.acos(arg(x));
          case 'atan':
            return (x) => Math.atan(arg(x));
          case 'sqrt':
            return (x) => Math.sqrt(arg(x));
          case 'abs':
            return (x) => Math.abs(arg(x));
          case 'ln':
            return (x) => Math.log(arg(x));
          case 'log':
            return (x) => Math.log10(arg(x));
          case 'exp':
            return (x) => Math.exp(arg(x));
          case 'floor':
            return (x) => Math.floor(arg(x));
          case 'ceil':
            return (x) => Math.ceil(arg(x));
        }
      }
      throw new Error(`Identificador desconhecido: ${tok.value}`);
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpr();
      if (peek()?.type !== 'rparen') throw new Error('Parêntese não fechado');
      consume();
      return inner;
    }
    throw new Error('Token inesperado na expressão');
  };

  const fn = parseExpr();
  if (pos < tokens.length) throw new Error('Tokens extras no final da expressão');
  return fn;
}

function escXml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTickNum(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

export function renderChartSpecToSvg(spec: ChartBuilderSpec): {
  svg: string;
  errors: string[];
} {
  if (spec.kind === 'number-line') {
    return { svg: renderNumberLineSvg(spec), errors: [] };
  }
  return renderCartesianSvg(spec);
}

function renderCartesianSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const W = Math.max(360, spec.widthPx || 640);
  const H = Math.max(260, spec.heightPx || 400);
  const padL = 54;
  const padR = 32;
  const padT = spec.title ? 42 : 24;
  const padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xMin = spec.xMin < spec.xMax ? spec.xMin : -6;
  const xMax = spec.xMin < spec.xMax ? spec.xMax : 6;
  const yMin = spec.yMin < spec.yMax ? spec.yMin : -4;
  const yMax = spec.yMin < spec.yMax ? spec.yMax : 6;
  const xStep = spec.xStep > 0 ? spec.xStep : 1;
  const yStep = spec.yStep > 0 ? spec.yStep : 1;

  const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y: number) => padT + ((yMax - y) / (yMax - yMin)) * plotH;

  const isGray = spec.themeStyle === 'grayscale-print';
  const axisColor = '#0F172A';
  const gridColor = isGray ? '#E5E7EB' : '#E2E8F0';
  const tickColor = '#475569';

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#FFFFFF; font-family: 'Source Serif 4', Georgia, serif;">`
  );
  parts.push(`<defs>
    <clipPath id="plotClip"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/></clipPath>
    <marker id="axisArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${axisColor}"/>
    </marker>
  </defs>`);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#FFFFFF"/>`);

  if (spec.title) {
    parts.push(
      `<text x="${W / 2}" y="22" text-anchor="middle" font-size="14" font-weight="bold" fill="#0F172A">${escXml(spec.title)}</text>`
    );
  }

  // Grid lines
  if (spec.showGrid) {
    const startX = Math.ceil(xMin / xStep) * xStep;
    for (let x = startX; x <= xMax + 1e-9; x += xStep) {
      const px = mapX(x);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="${gridColor}" stroke-width="1"/>`
      );
    }
    const startY = Math.ceil(yMin / yStep) * yStep;
    for (let y = startY; y <= yMax + 1e-9; y += yStep) {
      const py = mapY(y);
      parts.push(
        `<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${gridColor}" stroke-width="1"/>`
      );
    }
  }

  // Frame border
  parts.push(
    `<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#CBD5E1" stroke-width="1"/>`
  );

  // Axes (at y=0 and x=0 if inside bounds, else clamped to edge)
  const yAxisX = xMin <= 0 && xMax >= 0 ? mapX(0) : padL;
  const xAxisY = yMin <= 0 && yMax >= 0 ? mapY(0) : padT + plotH;

  parts.push(
    `<line x1="${padL}" y1="${xAxisY.toFixed(1)}" x2="${padL + plotW}" y2="${xAxisY.toFixed(1)}" stroke="${axisColor}" stroke-width="1.6"${spec.showAxisArrows ? ' marker-end="url(#axisArrow)"' : ''}/>`
  );
  parts.push(
    `<line x1="${yAxisX.toFixed(1)}" y1="${padT + plotH}" x2="${yAxisX.toFixed(1)}" y2="${padT}" stroke="${axisColor}" stroke-width="1.6"${spec.showAxisArrows ? ' marker-end="url(#axisArrow)"' : ''}/>`
  );

  // Axis ticks & numbers
  const startX = Math.ceil(xMin / xStep) * xStep;
  for (let x = startX; x <= xMax + 1e-9; x += xStep) {
    if (Math.abs(x) < 1e-9 && xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) continue;
    const px = mapX(x);
    parts.push(
      `<line x1="${px.toFixed(1)}" y1="${(xAxisY - 3).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(xAxisY + 3).toFixed(1)}" stroke="${axisColor}" stroke-width="1"/>`
    );
    const labelY = Math.min(H - 18, xAxisY + 15);
    parts.push(
      `<text x="${px.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="10.5" fill="${tickColor}">${formatTickNum(x)}</text>`
    );
  }
  const startY = Math.ceil(yMin / yStep) * yStep;
  for (let y = startY; y <= yMax + 1e-9; y += yStep) {
    if (Math.abs(y) < 1e-9 && xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) continue;
    const py = mapY(y);
    parts.push(
      `<line x1="${(yAxisX - 3).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(yAxisX + 3).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${axisColor}" stroke-width="1"/>`
    );
    const labelX = Math.max(24, yAxisX - 8);
    parts.push(
      `<text x="${labelX.toFixed(1)}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${tickColor}">${formatTickNum(y)}</text>`
    );
  }

  // Axis labels
  parts.push(
    `<text x="${padL + plotW + 10}" y="${(xAxisY + 4).toFixed(1)}" font-size="12" font-style="italic" font-weight="bold" fill="${axisColor}">${escXml(spec.xLabel || 'x')}</text>`
  );
  parts.push(
    `<text x="${(yAxisX + 8).toFixed(1)}" y="${padT + 12}" font-size="12" font-style="italic" font-weight="bold" fill="${axisColor}">${escXml(spec.yLabel || 'y')}</text>`
  );

  // Functions
  const errors: string[] = [];
  const grayPal = ['#0F172A', '#475569', '#64748B', '#1E293B'];
  const legendItems: { label: string; color: string; dashed?: boolean }[] = [];

  parts.push(`<g clip-path="url(#plotClip)">`);
  spec.functions.forEach((fnSpec, idx) => {
    if (!fnSpec.expression.trim()) return;
    const stroke = isGray ? grayPal[idx % grayPal.length] : fnSpec.color || '#1D4ED8';
    const dashAttr = fnSpec.dashed || (isGray && idx % 2 === 1) ? ' stroke-dasharray="6 4"' : '';
    try {
      const fn = compileMathExpression(fnSpec.expression);
      const samples = 240;
      const pathSegments: string[] = [];
      let curSeg: string[] = [];
      let prevY: number | null = null;

      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        const y = fn(x);
        if (!Number.isFinite(y) || Math.abs(y) > (yMax - yMin) * 8) {
          if (curSeg.length > 1) pathSegments.push(curSeg.join(' '));
          curSeg = [];
          prevY = null;
          continue;
        }
        if (prevY !== null && Math.abs(y - prevY) > (yMax - yMin) * 0.9) {
          // Avoid connecting across vertical asymptotes (e.g. 1/x, tan(x))
          if (curSeg.length > 1) pathSegments.push(curSeg.join(' '));
          curSeg = [];
        }
        const px = mapX(x).toFixed(2);
        const py = mapY(y).toFixed(2);
        curSeg.push(`${curSeg.length === 0 ? 'M' : 'L'} ${px} ${py}`);
        prevY = y;
      }
      if (curSeg.length > 1) pathSegments.push(curSeg.join(' '));

      pathSegments.forEach((d) => {
        parts.push(
          `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${fnSpec.strokeWidth || 2.2}"${dashAttr}/>`
        );
      });
      legendItems.push({
        label: fnSpec.label || `f(x) = ${fnSpec.expression}`,
        color: stroke,
        dashed: !!dashAttr,
      });
    } catch (e) {
      errors.push(`Erro em "${fnSpec.expression}": ${e instanceof Error ? e.message : 'inválida'}`);
    }
  });

  // Points
  spec.points.forEach((pt, idx) => {
    const px = mapX(pt.x);
    const py = mapY(pt.y);
    const col = isGray ? '#0F172A' : pt.color || '#B45309';
    parts.push(
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="${pt.filled ? col : '#FFFFFF'}" stroke="${col}" stroke-width="2"/>`
    );
    if (pt.label) {
      parts.push(
        `<text x="${(px + 7).toFixed(1)}" y="${(py - 7).toFixed(1)}" font-size="11" font-weight="600" fill="${col}">${escXml(pt.label)}</text>`
      );
    } else {
      void idx;
    }
  });
  parts.push(`</g>`);

  // Compact Legend box top-right inside plot if functions exist
  if (legendItems.length > 0) {
    const legW = 165;
    const legH = 14 + legendItems.length * 18;
    const lx = padL + plotW - legW - 8;
    const ly = padT + 8;
    parts.push(
      `<rect x="${lx}" y="${ly}" width="${legW}" height="${legH}" rx="4" fill="#FFFFFF" fill-opacity="0.92" stroke="#CBD5E1" stroke-width="1"/>`
    );
    legendItems.forEach((item, i) => {
      const iy = ly + 16 + i * 18;
      parts.push(
        `<line x1="${lx + 8}" y1="${iy - 3}" x2="${lx + 26}" y2="${iy - 3}" stroke="${item.color}" stroke-width="2.2"${item.dashed ? ' stroke-dasharray="5 3"' : ''}/>`
      );
      parts.push(
        `<text x="${lx + 32}" y="${iy}" font-size="10.5" fill="#0F172A">${escXml(item.label.slice(0, 22))}</text>`
      );
    });
  }

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors };
}

function renderNumberLineSvg(spec: ChartBuilderSpec): string {
  const W = Math.max(400, spec.widthPx || 640);
  const H = 180;
  const padL = 48;
  const padR = 48;
  const lineW = W - padL - padR;
  const axisY = 98;

  const nMin = spec.numberLineMin < spec.numberLineMax ? spec.numberLineMin : -5;
  const nMax = spec.numberLineMin < spec.numberLineMax ? spec.numberLineMax : 5;
  const step = spec.numberLineStep > 0 ? spec.numberLineStep : 1;
  const mapX = (v: number) => padL + ((v - nMin) / (nMax - nMin)) * lineW;

  const isGray = spec.themeStyle === 'grayscale-print';
  const axisCol = '#0F172A';
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#FFFFFF; font-family: 'Source Serif 4', Georgia, serif;">`
  );
  parts.push(`<defs>
    <marker id="nlArrowR" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${axisCol}"/>
    </marker>
    <marker id="nlArrowL" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 10 1 L 0 5 L 10 9 z" fill="${axisCol}"/>
    </marker>
  </defs>`);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#FFFFFF"/>`);

  if (spec.title) {
    parts.push(
      `<text x="${W / 2}" y="26" text-anchor="middle" font-size="13.5" font-weight="bold" fill="#0F172A">${escXml(spec.title)}</text>`
    );
  }

  // Main real number line
  parts.push(
    `<line x1="${padL - 12}" y1="${axisY}" x2="${W - padR + 12}" y2="${axisY}" stroke="${axisCol}" stroke-width="2" marker-start="url(#nlArrowL)" marker-end="url(#nlArrowR)"/>`
  );

  // Ticks
  const start = Math.ceil(nMin / step) * step;
  for (let v = start; v <= nMax + 1e-9; v += step) {
    const px = mapX(v);
    const isZero = Math.abs(v) < 1e-9;
    parts.push(
      `<line x1="${px.toFixed(1)}" y1="${axisY - (isZero ? 8 : 5)}" x2="${px.toFixed(1)}" y2="${axisY + (isZero ? 8 : 5)}" stroke="${axisCol}" stroke-width="${isZero ? 1.8 : 1.2}"/>`
    );
    parts.push(
      `<text x="${px.toFixed(1)}" y="${axisY + 24}" text-anchor="middle" font-size="11.5" font-weight="${isZero ? 'bold' : 'normal'}" fill="#334155">${formatTickNum(v)}</text>`
    );
  }

  if (spec.numberLineUnitLabel) {
    parts.push(
      `<text x="${W - padR + 18}" y="${axisY + 4}" font-size="12" font-style="italic" font-weight="bold" fill="${axisCol}">${escXml(spec.numberLineUnitLabel)}</text>`
    );
  }

  // Intervals
  spec.numberLineIntervals.forEach((iv, idx) => {
    const col = isGray ? '#0F172A' : iv.color || '#1D4ED8';
    const x1 = iv.leftRay ? padL - 8 : mapX(Math.max(nMin, Math.min(nMax, iv.from)));
    const x2 = iv.rightRay ? W - padR + 8 : mapX(Math.max(nMin, Math.min(nMax, iv.to)));
    const yOff = axisY - 12 - idx * 14;

    parts.push(
      `<line x1="${x1.toFixed(1)}" y1="${yOff}" x2="${x2.toFixed(1)}" y2="${yOff}" stroke="${col}" stroke-width="4" stroke-linecap="round"/>`
    );
    if (!iv.leftRay) {
      parts.push(
        `<circle cx="${x1.toFixed(1)}" cy="${yOff}" r="5" fill="${iv.leftInclusive ? col : '#FFFFFF'}" stroke="${col}" stroke-width="2.2"/>`
      );
    }
    if (!iv.rightRay) {
      parts.push(
        `<circle cx="${x2.toFixed(1)}" cy="${yOff}" r="5" fill="${iv.rightInclusive ? col : '#FFFFFF'}" stroke="${col}" stroke-width="2.2"/>`
      );
    }
    if (iv.label) {
      parts.push(
        `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${yOff - 10}" text-anchor="middle" font-size="11" font-weight="600" fill="${col}">${escXml(iv.label)}</text>`
      );
    }
  });

  // Markers
  spec.numberLineMarkers.forEach((mk) => {
    const px = mapX(Math.max(nMin, Math.min(nMax, mk.value)));
    const col = isGray ? '#0F172A' : mk.color || '#B45309';
    parts.push(
      `<circle cx="${px.toFixed(1)}" cy="${axisY}" r="5.5" fill="${mk.kind === 'open-dot' ? '#FFFFFF' : col}" stroke="${col}" stroke-width="2.2"/>`
    );
    if (mk.label) {
      parts.push(
        `<text x="${px.toFixed(1)}" y="${axisY - 14}" text-anchor="middle" font-size="11" font-weight="bold" fill="${col}">${escXml(mk.label)}</text>`
      );
    }
  });

  parts.push(`</svg>`);
  return parts.join('\n');
}

export function createDefaultChartSpec(kind: 'cartesian' | 'number-line' = 'cartesian'): ChartBuilderSpec {
  return {
    kind,
    title: kind === 'cartesian' ? 'Gráfico da Função Quadrática e Linear' : 'Intervalo na Reta Numérica',
    caption: kind === 'cartesian' ? 'Figura 1 — Representação cartesiana de f(x) e g(x)' : 'Figura 1 — Conjunto solução na reta real',
    sourceNote: 'Elaboração própria',
    widthPx: 640,
    heightPx: kind === 'cartesian' ? 380 : 180,
    themeStyle: 'editorial-color',
    showGrid: true,
    showAxisArrows: true,
    xMin: -5,
    xMax: 5,
    yMin: -4,
    yMax: 8,
    xStep: 1,
    yStep: 1,
    xLabel: 'x',
    yLabel: 'f(x)',
    functions: [
      { id: 'fn-1', expression: '0.5*x^2 - 1', label: 'f(x) = 0.5x² - 1', color: '#1D4ED8', strokeWidth: 2.3 },
      { id: 'fn-2', expression: 'x + 1', label: 'g(x) = x + 1', color: '#B45309', strokeWidth: 2, dashed: true },
    ],
    points: [
      { id: 'pt-1', x: -1, y: 0, label: 'A(-1, 0)', filled: true, color: '#0F172A' },
      { id: 'pt-2', x: 2, y: 3, label: 'P(2, 3)', filled: true, color: '#B45309' },
    ],
    numberLineMin: -5,
    numberLineMax: 5,
    numberLineStep: 1,
    numberLineUnitLabel: 'ℝ',
    numberLineMarkers: [
      { id: 'mk-1', value: -2, label: 'x₁ = -2', kind: 'closed-dot', color: '#B45309' },
    ],
    numberLineIntervals: [
      {
        id: 'iv-1',
        from: -1,
        to: 3,
        leftInclusive: false,
        rightInclusive: true,
        color: '#1D4ED8',
        label: '(-1, 3]',
      },
    ],
  };
}
