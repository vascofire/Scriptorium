import type { ChartBuilderSpec, ChartDataSeries, ChartKind } from '../types/editor';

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
  if (spec.kind === 'line') {
    return renderDataLineSvg(spec);
  }
  if (spec.kind === 'bar') {
    return renderBarChartSvg(spec);
  }
  if (spec.kind === 'scatter') {
    return renderScatterChartSvg(spec);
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

const DEFAULT_PALETTE = ['#1D4ED8', '#B45309', '#0F766E', '#7C3AED', '#BE123C'];
const GRAY_PALETTE = ['#0F172A', '#475569', '#64748B', '#94A3B8', '#334155'];

function niceBounds(minVal: number, maxVal: number, includeZero = false): { min: number; max: number; step: number } {
  let lo = includeZero ? Math.min(0, minVal) : minVal;
  let hi = includeZero ? Math.max(0, maxVal) : maxVal;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: 0, max: 10, step: 2 };
  if (Math.abs(hi - lo) < 1e-6) {
    hi = lo + 10;
  }
  const span = hi - lo;
  const rawStep = span / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  return { min: lo, max: hi, step };
}

function layoutLegendRows(
  series: ChartDataSeries[],
  startX: number,
  maxRightX: number
): { rows: { series: ChartDataSeries; idx: number; x: number; row: number }[]; rowCount: number } {
  const placed: { series: ChartDataSeries; idx: number; x: number; row: number }[] = [];
  let lx = startX;
  let row = 0;
  for (let idx = 0; idx < series.length; idx++) {
    const s = series[idx];
    const itemW = 34 + Math.min(18, (s.label || '').length) * 6.2;
    if (lx > startX && lx + itemW > maxRightX) {
      row += 1;
      lx = startX;
    }
    placed.push({ series: s, idx, x: lx, row });
    lx += itemW;
  }
  return { rows: placed, rowCount: Math.max(1, row + 1) };
}

function resolveAxisBounds(
  autoMin: number,
  autoMax: number,
  includeZero: boolean,
  autoBounds: boolean | undefined,
  manualMin: number,
  manualMax: number
): { min: number; max: number; step: number } {
  if (
    autoBounds === false &&
    Number.isFinite(manualMin) &&
    Number.isFinite(manualMax) &&
    manualMax > manualMin
  ) {
    return niceBounds(manualMin, manualMax, false);
  }
  return niceBounds(autoMin, autoMax, includeZero);
}

function renderDataLineSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const categories = spec.categories && spec.categories.length > 0 ? spec.categories : ['T1', 'T2', 'T3', 'T4'];
  const series = spec.dataSeries && spec.dataSeries.length > 0 ? spec.dataSeries : [];
  if (series.length === 0) {
    return { svg: renderEmptyChartPlaceholder(spec, 'Adicione pelo menos uma série numérica.'), errors: ['Sem séries de dados'] };
  }

  const allVals = series.flatMap((s) => s.values.filter((v) => Number.isFinite(v)));
  const bounds = resolveAxisBounds(
    allVals.length > 0 ? Math.min(...allVals) : 0,
    allVals.length > 0 ? Math.max(...allVals) : 100,
    true,
    spec.autoBounds,
    spec.yMin,
    spec.yMax
  );

  const W = Math.max(420, spec.widthPx || 640);
  const H = Math.max(280, spec.heightPx || 380);
  const padL = 62;
  const padR = 28;
  const legendLayout = layoutLegendRows(series, padL + 8, W - padR);
  const baseTop = spec.title ? 44 : 24;
  const padT = baseTop + (legendLayout.rowCount - 1) * 16;
  const padB = 64;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const isGray = spec.themeStyle === 'grayscale-print';

  const mapX = (idx: number) =>
    categories.length <= 1 ? padL + plotW / 2 : padL + (idx / (categories.length - 1)) * plotW;
  const mapY = (v: number) => padT + ((bounds.max - v) / (bounds.max - bounds.min)) * plotH;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#FFFFFF; font-family: 'Source Serif 4', Georgia, serif;">`,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="#FFFFFF"/>`,
  ];

  if (spec.title) {
    parts.push(`<text x="${W / 2}" y="21" text-anchor="middle" font-size="14" font-weight="bold" fill="#0F172A">${escXml(spec.title)}</text>`);
  }

  // Horizontal gridlines + Y ticks
  for (let y = bounds.min; y <= bounds.max + bounds.step * 0.001; y += bounds.step) {
    const py = mapY(y);
    if (spec.showGrid) {
      parts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${isGray ? '#E5E7EB' : '#E2E8F0'}" stroke-width="1"/>`);
    }
    parts.push(`<text x="${padL - 8}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#475569">${formatTickNum(y)}</text>`);
  }

  // Axes
  parts.push(`<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1.4"/>`);
  parts.push(`<line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1.4"/>`);

  // Categories on X
  categories.forEach((cat, i) => {
    const px = mapX(i);
    parts.push(`<line x1="${px.toFixed(1)}" y1="${padT + plotH}" x2="${px.toFixed(1)}" y2="${padT + plotH + 4}" stroke="#0F172A" stroke-width="1"/>`);
    parts.push(`<text x="${px.toFixed(1)}" y="${padT + plotH + 17}" text-anchor="middle" font-size="10.5" fill="#334155">${escXml(cat.slice(0, 14))}</text>`);
  });

  if (spec.xLabel) {
    parts.push(`<text x="${padL + plotW / 2}" y="${H - 12}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0F172A">${escXml(spec.xLabel)}</text>`);
  }
  if (spec.yLabel) {
    parts.push(`<text x="16" y="${padT + plotH / 2}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0F172A" transform="rotate(-90 16 ${padT + plotH / 2})">${escXml(spec.yLabel)}</text>`);
  }

  // Series lines + markers
  series.forEach((s, sIdx) => {
    const col = isGray ? GRAY_PALETTE[sIdx % GRAY_PALETTE.length] : s.color || DEFAULT_PALETTE[sIdx % DEFAULT_PALETTE.length];
    const dash = s.dashed || (isGray && sIdx % 2 === 1) ? ' stroke-dasharray="6 4"' : '';
    const pts = categories
      .map((_, i) => {
        const val = s.values[i];
        if (!Number.isFinite(val)) return null;
        return { px: mapX(i), py: mapY(val), val };
      })
      .filter((x): x is { px: number; py: number; val: number } => !!x);

    if (pts.length > 1) {
      const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.px.toFixed(1)} ${p.py.toFixed(1)}`).join(' ');
      parts.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="2.3"${dash}/>`);
    }
    pts.forEach((p) => {
      parts.push(`<circle cx="${p.px.toFixed(1)}" cy="${p.py.toFixed(1)}" r="4" fill="#FFFFFF" stroke="${col}" stroke-width="2.2"/>`);
      if (spec.showDataValues) {
        parts.push(`<text x="${p.px.toFixed(1)}" y="${(p.py - 8).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="${col}">${formatTickNum(p.val)}</text>`);
      }
    });
  });

  // Top legend (wrapped if multi-row)
  legendLayout.rows.forEach(({ series: s, idx, x: lx, row }) => {
    const col = isGray ? GRAY_PALETTE[idx % GRAY_PALETTE.length] : s.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
    const ly = (spec.title ? 34 : 14) + row * 15;
    const isDashed = s.dashed || (isGray && idx % 2 === 1);
    parts.push(`<line x1="${lx}" y1="${ly}" x2="${lx + 18}" y2="${ly}" stroke="${col}" stroke-width="2.3"${isDashed ? ' stroke-dasharray="5 3"' : ''}/>`);
    parts.push(`<text x="${lx + 23}" y="${ly + 3.5}" font-size="10.5" fill="#0F172A">${escXml(s.label.slice(0, 18))}</text>`);
  });

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

function renderBarChartSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const categories = spec.categories && spec.categories.length > 0 ? spec.categories : ['Grupo A', 'Grupo B', 'Grupo C'];
  const series = spec.dataSeries && spec.dataSeries.length > 0 ? spec.dataSeries : [];
  if (series.length === 0) {
    return { svg: renderEmptyChartPlaceholder(spec, 'Adicione séries para o gráfico de barras.'), errors: ['Sem séries de dados'] };
  }

  const allVals = series.flatMap((s) => s.values.filter((v) => Number.isFinite(v)));
  const bounds = resolveAxisBounds(
    Math.min(0, ...(allVals.length > 0 ? allVals : [0])),
    Math.max(1, ...(allVals.length > 0 ? allVals : [10])),
    true,
    spec.autoBounds,
    spec.yMin,
    spec.yMax
  );

  const W = Math.max(420, spec.widthPx || 640);
  const H = Math.max(280, spec.heightPx || 380);
  const padL = 62;
  const padR = 26;
  const legendLayout = layoutLegendRows(series, padL + 8, W - padR);
  const baseTop = spec.title ? 46 : 26;
  const padT = baseTop + (legendLayout.rowCount - 1) * 16;
  const padB = 64;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const isGray = spec.themeStyle === 'grayscale-print';

  const mapY = (v: number) => padT + ((bounds.max - v) / (bounds.max - bounds.min)) * plotH;
  const zeroY = Math.min(padT + plotH, Math.max(padT, mapY(0)));

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#FFFFFF; font-family: 'Source Serif 4', Georgia, serif;">`,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="#FFFFFF"/>`,
  ];

  if (spec.title) {
    parts.push(`<text x="${W / 2}" y="21" text-anchor="middle" font-size="14" font-weight="bold" fill="#0F172A">${escXml(spec.title)}</text>`);
  }

  for (let y = bounds.min; y <= bounds.max + bounds.step * 0.001; y += bounds.step) {
    const py = mapY(y);
    if (spec.showGrid) {
      parts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${isGray ? '#E5E7EB' : '#E2E8F0'}" stroke-width="1"/>`);
    }
    parts.push(`<text x="${padL - 8}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#475569">${formatTickNum(y)}</text>`);
  }

  const groupW = plotW / categories.length;
  const innerW = groupW * 0.72;
  const barW = Math.max(8, innerW / Math.max(1, series.length) - 2);

  categories.forEach((cat, cIdx) => {
    const groupStart = padL + cIdx * groupW + (groupW - barW * series.length - Math.max(0, series.length - 1) * 3) / 2;
    const center = padL + cIdx * groupW + groupW / 2;
    series.forEach((s, sIdx) => {
      const val = s.values[cIdx] ?? 0;
      const col = isGray ? GRAY_PALETTE[sIdx % GRAY_PALETTE.length] : s.color || DEFAULT_PALETTE[sIdx % DEFAULT_PALETTE.length];
      const bx = groupStart + sIdx * (barW + 3);
      const valY = mapY(val);
      const topY = Math.min(valY, zeroY);
      const barH = Math.max(1, Math.abs(valY - zeroY));
      parts.push(`<rect x="${bx.toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="1.5" fill="${col}" fill-opacity="0.9"/>`);
      if (spec.showDataValues !== false) {
        parts.push(`<text x="${(bx + barW / 2).toFixed(1)}" y="${(val >= 0 ? topY - 4 : topY + barH + 11).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#334155">${formatTickNum(val)}</text>`);
      }
    });
    parts.push(`<text x="${center.toFixed(1)}" y="${padT + plotH + 17}" text-anchor="middle" font-size="10.5" fill="#1E293B">${escXml(cat.slice(0, 15))}</text>`);
  });

  parts.push(`<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#0F172A" stroke-width="1.4"/>`);
  parts.push(`<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${padL + plotW}" y2="${zeroY.toFixed(1)}" stroke="#0F172A" stroke-width="1.4"/>`);

  if (spec.xLabel) {
    parts.push(`<text x="${padL + plotW / 2}" y="${H - 12}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0F172A">${escXml(spec.xLabel)}</text>`);
  }
  if (spec.yLabel) {
    parts.push(`<text x="16" y="${padT + plotH / 2}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0F172A" transform="rotate(-90 16 ${padT + plotH / 2})">${escXml(spec.yLabel)}</text>`);
  }

  legendLayout.rows.forEach(({ series: s, idx, x: lx, row }) => {
    const col = isGray ? GRAY_PALETTE[idx % GRAY_PALETTE.length] : s.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
    const ly = (spec.title ? 34 : 14) + row * 15;
    parts.push(`<rect x="${lx}" y="${ly - 6}" width="11" height="11" rx="1.5" fill="${col}"/>`);
    parts.push(`<text x="${lx + 15}" y="${ly + 3}" font-size="10.5" fill="#0F172A">${escXml(s.label.slice(0, 18))}</text>`);
  });

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

function renderScatterChartSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const series = spec.dataSeries && spec.dataSeries.length > 0 ? spec.dataSeries : [];
  const allPts = series.flatMap((s) => s.xyPoints || []);
  if (allPts.length === 0) {
    return { svg: renderEmptyChartPlaceholder(spec, 'Adicione pares (X, Y) para o gráfico de dispersão.'), errors: ['Sem pontos (X,Y)'] };
  }

  const xBounds = resolveAxisBounds(
    Math.min(...allPts.map((p) => p.x)),
    Math.max(...allPts.map((p) => p.x)),
    false,
    spec.autoBounds,
    spec.xMin,
    spec.xMax
  );
  const yBounds = resolveAxisBounds(
    Math.min(...allPts.map((p) => p.y)),
    Math.max(...allPts.map((p) => p.y)),
    false,
    spec.autoBounds,
    spec.yMin,
    spec.yMax
  );

  const W = Math.max(420, spec.widthPx || 640);
  const H = Math.max(280, spec.heightPx || 380);
  const padL = 62;
  const padR = 28;
  const legendLayout = layoutLegendRows(series, padL + 8, W - padR);
  const baseTop = spec.title ? 44 : 24;
  const padT = baseTop + (legendLayout.rowCount - 1) * 16;
  const padB = 56;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const isGray = spec.themeStyle === 'grayscale-print';

  const mapX = (x: number) => padL + ((x - xBounds.min) / (xBounds.max - xBounds.min)) * plotW;
  const mapY = (y: number) => padT + ((yBounds.max - y) / (yBounds.max - yBounds.min)) * plotH;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#FFFFFF; font-family: 'Source Serif 4', Georgia, serif;">`,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="#FFFFFF"/>`,
  ];

  if (spec.title) {
    parts.push(`<text x="${W / 2}" y="21" text-anchor="middle" font-size="14" font-weight="bold" fill="#0F172A">${escXml(spec.title)}</text>`);
  }

  for (let x = xBounds.min; x <= xBounds.max + xBounds.step * 0.001; x += xBounds.step) {
    const px = mapX(x);
    if (spec.showGrid) {
      parts.push(`<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="${isGray ? '#E5E7EB' : '#E2E8F0'}" stroke-width="1"/>`);
    }
    parts.push(`<text x="${px.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" font-size="10.5" fill="#475569">${formatTickNum(x)}</text>`);
  }

  for (let y = yBounds.min; y <= yBounds.max + yBounds.step * 0.001; y += yBounds.step) {
    const py = mapY(y);
    if (spec.showGrid) {
      parts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${isGray ? '#E5E7EB' : '#E2E8F0'}" stroke-width="1"/>`);
    }
    parts.push(`<text x="${padL - 8}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#475569">${formatTickNum(y)}</text>`);
  }

  const clipId = `scatter-clip-${W}-${H}-${Math.round(padT)}`;
  parts.push(
    `<defs><clipPath id="${clipId}"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/></clipPath></defs>`
  );
  parts.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#94A3B8" stroke-width="1"/>`);

  const showTrend = spec.showTrendline !== false;
  series.forEach((s, idx) => {
    const pts = s.xyPoints || [];
    const col = isGray ? GRAY_PALETTE[idx % GRAY_PALETTE.length] : s.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
    if (showTrend && pts.length >= 3) {
      const n = pts.length;
      const sx = pts.reduce((a, p) => a + p.x, 0);
      const sy = pts.reduce((a, p) => a + p.y, 0);
      const sxx = pts.reduce((a, p) => a + p.x * p.x, 0);
      const sxy = pts.reduce((a, p) => a + p.x * p.y, 0);
      const denom = n * sxx - sx * sx;
      if (Math.abs(denom) > 1e-9) {
        const slope = (n * sxy - sx * sy) / denom;
        const intercept = (sy - slope * sx) / n;
        const y1 = slope * xBounds.min + intercept;
        const y2 = slope * xBounds.max + intercept;
        parts.push(
          `<g clip-path="url(#${clipId})"><line x1="${mapX(xBounds.min).toFixed(1)}" y1="${mapY(y1).toFixed(1)}" x2="${mapX(xBounds.max).toFixed(1)}" y2="${mapY(y2).toFixed(1)}" stroke="${col}" stroke-width="1.5" stroke-dasharray="5 4" opacity="0.75"/></g>`
        );
      }
    }
    pts.forEach((p) => {
      const px = mapX(p.x);
      const py = mapY(p.y);
      parts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.8" fill="${col}" fill-opacity="0.82" stroke="#FFFFFF" stroke-width="1"/>`);
    });
  });

  legendLayout.rows.forEach(({ series: s, idx, x: lx, row }) => {
    const col = isGray ? GRAY_PALETTE[idx % GRAY_PALETTE.length] : s.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
    const ly = (spec.title ? 34 : 14) + row * 15;
    parts.push(`<circle cx="${lx + 6}" cy="${ly}" r="4.5" fill="${col}"/>`);
    parts.push(`<text x="${lx + 15}" y="${ly + 3.5}" font-size="10.5" fill="#0F172A">${escXml(s.label.slice(0, 18))}</text>`);
  });

  if (spec.xLabel) {
    parts.push(`<text x="${padL + plotW / 2}" y="${H - 12}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0F172A">${escXml(spec.xLabel)}</text>`);
  }
  if (spec.yLabel) {
    parts.push(`<text x="16" y="${padT + plotH / 2}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#0F172A" transform="rotate(-90 16 ${padT + plotH / 2})">${escXml(spec.yLabel)}</text>`);
  }

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

function renderEmptyChartPlaceholder(spec: ChartBuilderSpec, msg: string): string {
  const W = Math.max(420, spec.widthPx || 640);
  const H = 260;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:#FFFFFF; font-family: 'Source Serif 4', Georgia, serif;"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#F8FAFC" stroke="#CBD5E1"/><text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="#475569">${escXml(msg)}</text></svg>`;
}

function parseLocaleFloat(raw: string | undefined, allowCommaDecimal: boolean): number {
  if (!raw) return NaN;
  const cleaned = allowCommaDecimal ? raw.trim().replace(',', '.') : raw.trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function parseTabularCsvToChartData(
  csvText: string,
  kind: 'line' | 'bar' | 'scatter'
): { categories: string[]; dataSeries: ChartDataSeries[] } {
  const lines = (csvText || '')
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { categories: [], dataSeries: [] };
  }

  const usesSemiOrTab = lines[0].includes(';') || lines[0].includes('\t');
  const sep = lines[0].includes('\t') ? '\t' : usesSemiOrTab ? ';' : ',';
  const rows = lines.map((r) => r.split(sep).map((c) => c.trim()));
  const allowCommaDecimal = sep !== ',';

  const header = rows[0];
  const body = rows.slice(1);

  if (kind === 'scatter') {
    const pts = body
      .map((r) => ({
        x: parseLocaleFloat(r[0], allowCommaDecimal),
        y: parseLocaleFloat(r[1], allowCommaDecimal),
      }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    return {
      categories: [],
      dataSeries: [
        {
          id: 'ser-1',
          label: header[1] ? `${header[0]} vs ${header[1]}` : 'Dispersão',
          color: DEFAULT_PALETTE[0],
          values: [],
          xyPoints: pts,
        },
      ],
    };
  }

  const categories = body.map((r) => r[0] || '');
  const seriesCount = Math.max(1, header.length - 1);
  const dataSeries: ChartDataSeries[] = [];
  for (let col = 1; col <= seriesCount; col++) {
    dataSeries.push({
      id: `ser-${col}`,
      label: header[col] || `Série ${col}`,
      color: DEFAULT_PALETTE[(col - 1) % DEFAULT_PALETTE.length],
      values: body.map((r) => {
        const n = parseLocaleFloat(r[col], allowCommaDecimal);
        return Number.isFinite(n) ? n : 0;
      }),
    });
  }
  return { categories, dataSeries };
}

export function createDefaultChartSpec(kind: ChartKind = 'cartesian'): ChartBuilderSpec {
  const defaultTitle =
    kind === 'cartesian'
      ? 'Gráfico da Função Quadrática e Linear'
      : kind === 'number-line'
      ? 'Intervalo na Reta Numérica'
      : kind === 'line'
      ? 'Evolução Longitudinal dos Indicadores'
      : kind === 'bar'
      ? 'Comparação por Categoria / Grupo'
      : 'Dispersão entre Variáveis X e Y';

  const defaultCaption =
    kind === 'cartesian'
      ? 'Representação cartesiana de f(x) e g(x)'
      : kind === 'number-line'
      ? 'Conjunto solução na reta real'
      : kind === 'line'
      ? 'Série temporal de indicadores observados'
      : kind === 'bar'
      ? 'Distribuição comparativa entre grupos analisados'
      : 'Diagrama de dispersão com tendência linear';

  return {
    kind,
    figureId: `fig-${Date.now().toString(36)}`,
    title: defaultTitle,
    caption: defaultCaption,
    sourceNote: 'Elaboração própria',
    widthPx: 640,
    heightPx: kind === 'number-line' ? 180 : 380,
    themeStyle: 'editorial-color',
    showGrid: true,
    showAxisArrows: true,
    xMin: -5,
    xMax: 5,
    yMin: -4,
    yMax: 8,
    xStep: 1,
    yStep: 1,
    xLabel: kind === 'line' ? 'Período' : kind === 'bar' ? 'Categorias' : kind === 'scatter' ? 'Variável X' : 'x',
    yLabel: kind === 'scatter' ? 'Variável Y' : kind === 'cartesian' ? 'f(x)' : 'Valor',
    functions: [
      { id: 'fn-1', expression: '0.5*x^2 - 1', label: 'f(x) = 0.5x² - 1', color: '#1D4ED8', strokeWidth: 2.3 },
      { id: 'fn-2', expression: 'x + 1', label: 'g(x) = x + 1', color: '#B45309', strokeWidth: 2, dashed: true },
    ],
    points: [
      { id: 'pt-1', x: -1, y: 0, label: 'A(-1, 0)', filled: true, color: '#0F172A' },
      { id: 'pt-2', x: 2, y: 3, label: 'P(2, 3)', filled: true, color: '#B45309' },
    ],
    categories: ['2021', '2022', '2023', '2024', '2025'],
    dataSeries:
      kind === 'scatter'
        ? [
            {
              id: 'ser-1',
              label: 'Amostra observada',
              color: '#1D4ED8',
              values: [],
              xyPoints: [
                { x: 1.2, y: 2.4 },
                { x: 2.0, y: 3.5 },
                { x: 2.8, y: 3.9 },
                { x: 3.5, y: 5.1 },
                { x: 4.3, y: 5.8 },
                { x: 5.1, y: 6.7 },
              ],
            },
          ]
        : [
            {
              id: 'ser-1',
              label: 'Grupo Experimental',
              color: '#1D4ED8',
              values: [42, 51, 63, 74, 82],
            },
            {
              id: 'ser-2',
              label: 'Grupo Controlo',
              color: '#B45309',
              values: [40, 44, 48, 52, 55],
              dashed: true,
            },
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
