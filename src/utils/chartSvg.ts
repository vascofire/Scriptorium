import type {
  ChartBuilderSpec,
  ChartColorPaletteId,
  ChartDataSeries,
  ChartKind,
  PieSliceSpec,
} from '../types/editor';
import {
  buildDelimitedZoomContext,
  computeNumberLineIntervalOperation,
  computeSetRegionsAndResult,
  formatIntervalNotation,
  renderCustomDrawingTextsSvg,
  renderFractionDiagramSvg,
  renderSetsVennSvg,
} from './mathDiagrams';
import {
  extractCustomArrowOverlayPositions,
  type CustomArrowOverlayMetric,
} from './customAnnotations';

export {
  computeNumberLineIntervalOperation,
  computeSetRegionsAndResult,
  extractCustomArrowOverlayPositions,
  formatIntervalNotation,
  type CustomArrowOverlayMetric,
};

export interface CustomTextOverlayMetric {
  id: string;
  sx: number;
  sy: number;
  bw: number;
  bh: number;
}

export function extractCustomTextOverlayPositions(svg: string): {
  viewBoxW: number;
  viewBoxH: number;
  items: CustomTextOverlayMetric[];
} {
  const vbMatch = svg.match(/viewBox="[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)"/);
  const viewBoxW = vbMatch ? Number(vbMatch[1]) || 640 : 640;
  const viewBoxH = vbMatch ? Number(vbMatch[2]) || 400 : 400;
  const items: CustomTextOverlayMetric[] = [];
  const re =
    /data-custom-text-id="([^"]+)"\s+data-sx="([-\d.]+)"\s+data-sy="([-\d.]+)"\s+data-bw="([\d.]+)"\s+data-bh="([\d.]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    items.push({
      id: m[1].replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&'),
      sx: Number(m[2]),
      sy: Number(m[3]),
      bw: Number(m[4]),
      bh: Number(m[5]),
    });
  }
  return { viewBoxW, viewBoxH, items };
}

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

export const CHART_COLOR_PALETTES: Record<
  ChartColorPaletteId,
  { label: string; labelEn: string; colors: string[] }
> = {
  editorial: {
    label: 'Editorial Clássico',
    labelEn: 'Classic Editorial',
    colors: ['#1D4ED8', '#B45309', '#0F766E', '#7C3AED', '#BE123C', '#0369A1', '#4D7C0F'],
  },
  'okabe-ito': {
    label: 'Okabe-Ito (Daltonismo)',
    labelEn: 'Okabe-Ito (Colorblind-safe)',
    colors: ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#D55E00', '#56B4E9', '#F0E442'],
  },
  ocean: {
    label: 'Oceano Académico',
    labelEn: 'Academic Ocean',
    colors: ['#0F4C81', '#1D70B8', '#3B9AB2', '#78B7C5', '#0D9488', '#1E3A8A', '#60A5FA'],
  },
  earth: {
    label: 'Terracota & Sálvia',
    labelEn: 'Terracotta & Sage',
    colors: ['#9A3412', '#C2410C', '#D97706', '#3F6212', '#115E59', '#78350F', '#84CC16'],
  },
  grayscale: {
    label: 'Escala de Cinzentos (P&B)',
    labelEn: 'Grayscale (B&W)',
    colors: ['#0F172A', '#334155', '#475569', '#64748B', '#94A3B8', '#CBD5E1', '#1E293B'],
  },
};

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

function formatTickNum(v: number, decimals?: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  if (typeof decimals === 'number' && Number.isFinite(decimals)) {
    const d = Math.max(0, Math.min(4, Math.round(decimals)));
    return Number(v.toFixed(d)).toFixed(d);
  }
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

function formatDataVal(v: number, spec: ChartBuilderSpec): string {
  const num = formatTickNum(v, spec.decimalPlaces);
  return spec.valueSuffix ? `${num}${spec.valueSuffix}` : num;
}

function hexLuminance(hex: string): number {
  const clean = (hex || '#FFFFFF').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 1;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastInkForHex(bgHex: string): string {
  return hexLuminance(bgHex) < 0.45 ? '#F8FAFC' : '#0F172A';
}

interface ChartVisualStyle {
  isGray: boolean;
  palette: string[];
  fontCss: string;
  fontScale: number;
  legendScale: number;
  fs: (px: number) => number;
  ls: (px: number) => number;
  bgColor: string;
  plotBgColor: string | null;
  darkCanvas: boolean;
  inkColor: string;
  mutedColor: string;
  customTextColor: string | null;
  tc: (fallback: string) => string;
  frameStroke: string;
  gridStroke: string;
  gridOpacity: number;
  gridDashAttr: string;
  titleAlign: 'center' | 'left';
  legendPos: 'top' | 'bottom' | 'right' | 'none';
  legendOffsetX: number;
  legendOffsetY: number;
}

function resolveChartStyle(spec: ChartBuilderSpec): ChartVisualStyle {
  const isGray = spec.themeStyle === 'grayscale-print' || spec.colorPaletteId === 'grayscale';
  const paletteId: ChartColorPaletteId = isGray
    ? 'grayscale'
    : spec.colorPaletteId && CHART_COLOR_PALETTES[spec.colorPaletteId]
    ? spec.colorPaletteId
    : 'editorial';
  const palette = CHART_COLOR_PALETTES[paletteId].colors;

  const fontCss =
    spec.fontFamily === 'sans'
      ? "'Plus Jakarta Sans', Arial, sans-serif"
      : spec.fontFamily === 'mono'
      ? "'JetBrains Mono', monospace"
      : "'Source Serif 4', Georgia, serif";

  const fontScale =
    typeof spec.fontScale === 'number' && Number.isFinite(spec.fontScale)
      ? Math.max(0.8, Math.min(1.35, spec.fontScale))
      : 1;

  const legendScale =
    typeof spec.legendScale === 'number' && Number.isFinite(spec.legendScale)
      ? Math.max(0.6, Math.min(2.2, spec.legendScale))
      : 1;

  const bgColor = spec.backgroundColor || '#FFFFFF';
  const darkCanvas = hexLuminance(bgColor) < 0.4;
  const plotBgColor =
    spec.plotBackgroundColor && spec.plotBackgroundColor !== 'transparent'
      ? spec.plotBackgroundColor
      : null;

  const inkColor = darkCanvas ? '#F8FAFC' : '#0F172A';
  const mutedColor = darkCanvas ? '#CBD5E1' : '#475569';
  const customTextColor =
    spec.textColorMode === 'custom' && typeof spec.textColor === 'string' && spec.textColor.trim()
      ? spec.textColor.trim()
      : null;
  const frameStroke = darkCanvas ? '#475569' : '#CBD5E1';
  const gridStroke = darkCanvas ? '#334155' : isGray ? '#D1D5DB' : '#E2E8F0';
  const gridOpacity =
    typeof spec.gridOpacity === 'number' && Number.isFinite(spec.gridOpacity)
      ? Math.max(0.1, Math.min(1, spec.gridOpacity))
      : 0.9;

  const gridDashAttr =
    spec.gridStyle === 'dashed'
      ? ' stroke-dasharray="5 4"'
      : spec.gridStyle === 'dotted'
      ? ' stroke-dasharray="2 3"'
      : '';

  const legendOffsetX =
    typeof spec.legendOffsetX === 'number' && Number.isFinite(spec.legendOffsetX)
      ? Math.max(-420, Math.min(420, Math.round(spec.legendOffsetX)))
      : 0;
  const legendOffsetY =
    typeof spec.legendOffsetY === 'number' && Number.isFinite(spec.legendOffsetY)
      ? Math.max(-320, Math.min(320, Math.round(spec.legendOffsetY)))
      : 0;

  return {
    isGray,
    palette,
    fontCss,
    fontScale,
    legendScale,
    fs: (px: number) => Number((px * fontScale).toFixed(1)),
    ls: (px: number) => Number((px * fontScale * legendScale).toFixed(1)),
    bgColor,
    plotBgColor,
    darkCanvas,
    inkColor,
    mutedColor,
    customTextColor,
    tc: (fallback: string) => customTextColor || fallback,
    frameStroke,
    gridStroke,
    gridOpacity,
    gridDashAttr,
    titleAlign: spec.titleAlign === 'left' ? 'left' : 'center',
    legendPos: spec.legendPosition || 'top',
    legendOffsetX,
    legendOffsetY,
  };
}

function resolveSeriesColor(
  idx: number,
  explicitColor: string | undefined,
  style: ChartVisualStyle,
  usePaletteDirectly = false
): string {
  if (style.isGray) return style.palette[idx % style.palette.length];
  if (usePaletteDirectly || !explicitColor) return style.palette[idx % style.palette.length];
  return explicitColor;
}

function renderPointMarker(
  cx: number,
  cy: number,
  r: number,
  shape: 'circle' | 'square' | 'diamond' | 'triangle' | 'none',
  fill: string,
  stroke: string,
  strokeWidth = 1.6,
  fillOpacity = 1
): string {
  if (shape === 'none') return '';
  const x = cx.toFixed(1);
  const y = cy.toFixed(1);
  if (shape === 'square') {
    const s = (r * 1.75).toFixed(1);
    return `<rect x="${(cx - r * 0.875).toFixed(1)}" y="${(cy - r * 0.875).toFixed(1)}" width="${s}" height="${s}" rx="1" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`;
  }
  if (shape === 'diamond') {
    const d = r * 1.25;
    return `<polygon points="${x},${(cy - d).toFixed(1)} ${(cx + d).toFixed(1)},${y} ${x},${(cy + d).toFixed(1)} ${(cx - d).toFixed(1)},${y}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`;
  }
  if (shape === 'triangle') {
    const h = r * 1.25;
    return `<polygon points="${x},${(cy - h).toFixed(1)} ${(cx + h).toFixed(1)},${(cy + h * 0.85).toFixed(1)} ${(cx - h).toFixed(1)},${(cy + h * 0.85).toFixed(1)}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`;
  }
  return `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`;
}

function renderTitleSvg(spec: ChartBuilderSpec, W: number, padL: number, style: ChartVisualStyle): string {
  if (!spec.title) return '';
  const tx = style.titleAlign === 'left' ? padL : W / 2;
  const anchor = style.titleAlign === 'left' ? 'start' : 'middle';
  return `<text x="${tx}" y="${style.fs(22)}" text-anchor="${anchor}" font-size="${style.fs(14)}" font-weight="bold" fill="${style.tc(style.inkColor)}">${escXml(spec.title)}</text>`;
}

export function applyChartViewportZoomCrop(
  svg: string,
  spec: Pick<ChartBuilderSpec, 'chartZoom' | 'chartPanX' | 'chartPanY'>
): string {
  const zoom =
    typeof spec.chartZoom === 'number' && Number.isFinite(spec.chartZoom)
      ? Math.max(0.5, Math.min(3, spec.chartZoom))
      : 1;
  const panX =
    typeof spec.chartPanX === 'number' && Number.isFinite(spec.chartPanX) ? spec.chartPanX : 0;
  const panY =
    typeof spec.chartPanY === 'number' && Number.isFinite(spec.chartPanY) ? spec.chartPanY : 0;

  if (Math.abs(zoom - 1) < 0.005 && Math.abs(panX) < 0.5 && Math.abs(panY) < 0.5) {
    return svg;
  }

  const vbMatch = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svg);
  if (!vbMatch) return svg;
  const W = Number(vbMatch[1]);
  const H = Number(vbMatch[2]);
  if (!Number.isFinite(W) || !Number.isFinite(H) || W <= 0 || H <= 0) return svg;

  const cropW = W / zoom;
  const cropH = H / zoom;
  const vx = (W - cropW) / 2 + panX;
  const vy = (H - cropH) / 2 + panY;

  let out = svg.replace(
    /viewBox="0 0 \d+(?:\.\d+)? \d+(?:\.\d+)?"/,
    `viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${cropW.toFixed(1)} ${cropH.toFixed(1)}"`
  );
  // Ensure background rect always covers the cropped/zoomed-out viewBox
  out = out.replace(
    /<rect x="0" y="0" width="\d+(?:\.\d+)?" height="\d+(?:\.\d+)?" fill="([^"]+)"\/>/,
    (_m, fillCol: string) =>
      `<rect x="${(vx - 12).toFixed(1)}" y="${(vy - 12).toFixed(1)}" width="${(cropW + 24).toFixed(1)}" height="${(cropH + 24).toFixed(1)}" fill="${fillCol}"/>`
  );
  return out;
}

export function renderChartSpecToSvg(spec: ChartBuilderSpec): {
  svg: string;
  errors: string[];
} {
  if (spec.kind === 'number-line') {
    return { svg: renderNumberLineSvg(spec), errors: [] };
  }
  if (spec.kind === 'fractions') {
    return renderFractionDiagramSvg(spec, resolveChartStyle(spec));
  }
  if (spec.kind === 'sets') {
    return renderSetsVennSvg(spec, resolveChartStyle(spec));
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
  if (spec.kind === 'pie') {
    return renderPieChartSvg(spec);
  }
  return renderCartesianSvg(spec);
}

// ============================================================================
// CARTESIAN GRAPH
// ============================================================================

function renderCartesianSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const style = resolveChartStyle(spec);
  const W = Math.max(360, spec.widthPx || 640);
  const H = Math.max(260, spec.heightPx || 400);
  const legendItemsPending = spec.functions.filter((f) => f.expression.trim());
  const showLegend = style.legendPos !== 'none' && legendItemsPending.length > 0;
  const legendRightW =
    showLegend && style.legendPos === 'right'
      ? Math.round(148 * Math.min(1.75, style.legendScale))
      : 0;
  const legendBottomReserve =
    showLegend && style.legendPos === 'bottom'
      ? Math.round(24 * Math.max(0.85, style.legendScale))
      : 0;

  const basePadL = 54;
  const basePadR = 32 + legendRightW;
  const basePadT =
    (spec.title ? 42 : 24) + (showLegend && style.legendPos === 'top' ? 22 : 0);
  const basePadB = 46 + legendBottomReserve;
  const availW = W - basePadL - basePadR;
  const availH = H - basePadT - basePadB;

  const xMin = spec.xMin < spec.xMax ? spec.xMin : -6;
  const xMax = spec.xMin < spec.xMax ? spec.xMax : 6;
  const yMin = spec.yMin < spec.yMax ? spec.yMin : -4;
  const yMax = spec.yMin < spec.yMax ? spec.yMax : 6;
  const xStep = spec.xStep > 0 ? spec.xStep : 1;
  const yStep = spec.yStep > 0 ? spec.yStep : 1;

  // Axis visual aspect ratio (1:1 orthonormal units, 2:1, 1:2, custom, or auto)
  const aspectMode = spec.cartesianAspectMode || 'auto';
  const targetRatio =
    aspectMode === '1:1'
      ? 1
      : aspectMode === '2:1'
      ? 2
      : aspectMode === '1:2'
      ? 0.5
      : aspectMode === 'custom'
      ? Math.max(0.2, Math.min(5, spec.cartesianAspectRatio || 1))
      : null;

  let plotW = availW;
  let plotH = availH;
  let padL = basePadL;
  let padT = basePadT;

  if (targetRatio !== null) {
    const dx = xMax - xMin;
    const dy = yMax - yMin;
    const scale = Math.min(availW / (dx * targetRatio), availH / dy);
    plotW = scale * dx * targetRatio;
    plotH = scale * dy;
    padL = basePadL + (availW - plotW) / 2;
    padT = basePadT + (availH - plotH) / 2;
  }

  const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y: number) => padT + ((yMax - y) / (yMax - yMin)) * plotH;

  const axisColor = style.inkColor;
  const tickColor = style.mutedColor;
  const axisThick =
    typeof spec.axisThickness === 'number' && spec.axisThickness > 0
      ? Math.max(0.8, Math.min(4.5, spec.axisThickness))
      : 1.6;
  const tickThick =
    typeof spec.tickThickness === 'number' && spec.tickThickness > 0
      ? Math.max(0.5, Math.min(3.5, spec.tickThickness))
      : 1;
  const showUnits = spec.rulerShowUnits !== false;
  const showHalves = !!spec.rulerShowHalves;
  const showTenths = !!spec.rulerShowTenths;

  const clipId = `plotClip-${W}-${H}-${Math.round(padT)}`;
  const zY = (spec.title ? 34 : 8) + (showLegend && style.legendPos === 'top' ? 20 : 0);
  const zH = Math.max(80, H - zY - legendBottomReserve - 6);
  const zW = Math.max(120, W - (showLegend && style.legendPos === 'right' ? legendRightW : 8));
  const zoomCtx = buildDelimitedZoomContext(spec, { x: 4, y: zY, w: zW, h: zH }, `cart-${W}-${H}`);

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`
  );
  parts.push(`<defs>
    <clipPath id="${clipId}"><rect x="${padL.toFixed(1)}" y="${padT.toFixed(1)}" width="${plotW.toFixed(1)}" height="${plotH.toFixed(1)}"/></clipPath>
    <marker id="axisArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${axisColor}"/>
    </marker>
  </defs>`);
  parts.push(zoomCtx.clipDef);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`);
  parts.push(renderTitleSvg(spec, W, padL, style));

  if (zoomCtx.active) parts.push(zoomCtx.openGroup);

  if (style.plotBgColor) {
    parts.push(
      `<rect x="${padL.toFixed(1)}" y="${padT.toFixed(1)}" width="${plotW.toFixed(1)}" height="${plotH.toFixed(1)}" fill="${style.plotBgColor}"/>`
    );
  }

  // Grid lines
  if (spec.showGrid) {
    const startX = Math.ceil(xMin / xStep) * xStep;
    for (let x = startX; x <= xMax + 1e-9; x += xStep) {
      const px = mapX(x);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${padT.toFixed(1)}" x2="${px.toFixed(1)}" y2="${(padT + plotH).toFixed(1)}" stroke="${style.gridStroke}" stroke-opacity="${style.gridOpacity}" stroke-width="1"${style.gridDashAttr}/>`
      );
    }
    const startY = Math.ceil(yMin / yStep) * yStep;
    for (let y = startY; y <= yMax + 1e-9; y += yStep) {
      const py = mapY(y);
      parts.push(
        `<line x1="${padL.toFixed(1)}" y1="${py.toFixed(1)}" x2="${(padL + plotW).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${style.gridStroke}" stroke-opacity="${style.gridOpacity}" stroke-width="1"${style.gridDashAttr}/>`
      );
    }
  }

  // Optional Frame border
  if (spec.cartesianShowFrame !== false) {
    parts.push(
      `<rect x="${padL.toFixed(1)}" y="${padT.toFixed(1)}" width="${plotW.toFixed(1)}" height="${plotH.toFixed(1)}" fill="none" stroke="${style.frameStroke}" stroke-width="1"/>`
    );
  }

  // Axes
  const yAxisX = xMin <= 0 && xMax >= 0 ? mapX(0) : padL;
  const xAxisY = yMin <= 0 && yMax >= 0 ? mapY(0) : padT + plotH;

  parts.push(
    `<line x1="${padL.toFixed(1)}" y1="${xAxisY.toFixed(1)}" x2="${(padL + plotW).toFixed(1)}" y2="${xAxisY.toFixed(1)}" stroke="${axisColor}" stroke-width="${axisThick}"${spec.showAxisArrows ? ' marker-end="url(#axisArrow)"' : ''}/>`
  );
  parts.push(
    `<line x1="${yAxisX.toFixed(1)}" y1="${(padT + plotH).toFixed(1)}" x2="${yAxisX.toFixed(1)}" y2="${padT.toFixed(1)}" stroke="${axisColor}" stroke-width="${axisThick}"${spec.showAxisArrows ? ' marker-end="url(#axisArrow)"' : ''}/>`
  );

  // Graduated ruler ticks & repositionable tick labels
  const unitSpanX = (xMax - xMin) / xStep;
  const unitSpanY = (yMax - yMin) / yStep;
  const startX = Math.ceil(xMin / xStep) * xStep;
  const startY = Math.ceil(yMin / yStep) * yStep;
  const xTickPos = spec.cartesianXTickPosition || 'below';
  const yTickPos = spec.cartesianYTickPosition || 'left';
  const tickOff =
    typeof spec.cartesianTickOffset === 'number' && Number.isFinite(spec.cartesianTickOffset)
      ? Math.max(-8, Math.min(20, spec.cartesianTickOffset))
      : 0;

  if (showTenths && unitSpanX <= 30) {
    const subStartX = Math.ceil((xMin / (xStep * 0.1)) - 1e-6) * (xStep * 0.1);
    for (let x = subStartX; x <= xMax + 1e-9; x += xStep * 0.1) {
      const rem = Math.abs((x / xStep) - Math.round(x / xStep));
      const remHalf = Math.abs((x / xStep) - (Math.floor(x / xStep) + 0.5));
      if (rem < 0.02 || remHalf < 0.02) continue;
      const px = mapX(x);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${(xAxisY - 2.2).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(xAxisY + 2.2).toFixed(1)}" stroke="${tickColor}" stroke-width="${Math.max(0.5, tickThick * 0.7).toFixed(2)}"/>`
      );
    }
  }
  if (showHalves && unitSpanX <= 60) {
    for (let x = startX - xStep + xStep * 0.5; x <= xMax + 1e-9; x += xStep) {
      if (x < xMin - 1e-9 || x > xMax + 1e-9) continue;
      const px = mapX(x);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${(xAxisY - 4).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(xAxisY + 4).toFixed(1)}" stroke="${axisColor}" stroke-width="${Math.max(0.6, tickThick * 0.85).toFixed(2)}"/>`
      );
    }
  }
  if (showUnits) {
    for (let x = startX; x <= xMax + 1e-9; x += xStep) {
      if (Math.abs(x) < 1e-9 && xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) continue;
      const px = mapX(x);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${(xAxisY - 6).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(xAxisY + 6).toFixed(1)}" stroke="${axisColor}" stroke-width="${tickThick}"/>`
      );
      if (xTickPos !== 'none') {
        const labelY =
          xTickPos === 'above'
            ? Math.max(padT + 10, xAxisY - 9 - tickOff)
            : Math.min(H - 12, xAxisY + 16 + tickOff);
        parts.push(
          `<text x="${px.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="${style.fs(10.5)}" fill="${style.tc(tickColor)}" stroke="${style.bgColor}" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round">${formatTickNum(x, spec.decimalPlaces)}</text>`
        );
      }
    }
  }

  if (showTenths && unitSpanY <= 30) {
    const subStartY = Math.ceil((yMin / (yStep * 0.1)) - 1e-6) * (yStep * 0.1);
    for (let y = subStartY; y <= yMax + 1e-9; y += yStep * 0.1) {
      const rem = Math.abs((y / yStep) - Math.round(y / yStep));
      const remHalf = Math.abs((y / yStep) - (Math.floor(y / yStep) + 0.5));
      if (rem < 0.02 || remHalf < 0.02) continue;
      const py = mapY(y);
      parts.push(
        `<line x1="${(yAxisX - 2.2).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(yAxisX + 2.2).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${tickColor}" stroke-width="${Math.max(0.5, tickThick * 0.7).toFixed(2)}"/>`
      );
    }
  }
  if (showHalves && unitSpanY <= 60) {
    for (let y = startY - yStep + yStep * 0.5; y <= yMax + 1e-9; y += yStep) {
      if (y < yMin - 1e-9 || y > yMax + 1e-9) continue;
      const py = mapY(y);
      parts.push(
        `<line x1="${(yAxisX - 4).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(yAxisX + 4).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${axisColor}" stroke-width="${Math.max(0.6, tickThick * 0.85).toFixed(2)}"/>`
      );
    }
  }
  if (showUnits) {
    for (let y = startY; y <= yMax + 1e-9; y += yStep) {
      if (Math.abs(y) < 1e-9 && xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) continue;
      const py = mapY(y);
      parts.push(
        `<line x1="${(yAxisX - 6).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(yAxisX + 6).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${axisColor}" stroke-width="${tickThick}"/>`
      );
      if (yTickPos !== 'none') {
        const isRight = yTickPos === 'right';
        const labelX = isRight
          ? Math.min(padL + plotW - 6, yAxisX + 9 + tickOff)
          : Math.max(16, yAxisX - 9 - tickOff);
        const anchor = isRight ? 'start' : 'end';
        parts.push(
          `<text x="${labelX.toFixed(1)}" y="${(py + 3.5).toFixed(1)}" text-anchor="${anchor}" font-size="${style.fs(10.5)}" fill="${style.tc(tickColor)}" stroke="${style.bgColor}" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round">${formatTickNum(y, spec.decimalPlaces)}</text>`
        );
      }
    }
  }

  if (spec.cartesianShowOriginZero && xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
    const zeroX = yTickPos === 'right' ? yAxisX + 8 + tickOff : yAxisX - 6 - tickOff;
    const zeroAnchor = yTickPos === 'right' ? 'start' : 'end';
    const zeroY = xTickPos === 'above' ? xAxisY - 8 - tickOff : xAxisY + 14 + tickOff;
    parts.push(
      `<text x="${zeroX.toFixed(1)}" y="${zeroY.toFixed(1)}" text-anchor="${zeroAnchor}" font-size="${style.fs(10)}" fill="${style.tc(tickColor)}">0</text>`
    );
  }

  const fnNotation =
    spec.cartesianFunctionNotation || (spec.yLabel?.trim() === 'y' ? 'y' : 'fx');
  const yAxisLbl =
    spec.cartesianFunctionNotation === 'y' && (!spec.yLabel || spec.yLabel === 'f(x)')
      ? 'y'
      : spec.cartesianFunctionNotation === 'fx' && (!spec.yLabel || spec.yLabel === 'y')
      ? 'f(x)'
      : spec.yLabel || (fnNotation === 'y' ? 'y' : 'f(x)');

  // Axis labels
  parts.push(
    `<text x="${(padL + plotW + 10).toFixed(1)}" y="${(xAxisY + 4).toFixed(1)}" font-size="${style.fs(12)}" font-style="italic" font-weight="bold" fill="${style.tc(axisColor)}">${escXml(spec.xLabel || 'x')}</text>`
  );
  parts.push(
    `<text x="${(yAxisX + 8).toFixed(1)}" y="${(padT + 12).toFixed(1)}" font-size="${style.fs(12)}" font-style="italic" font-weight="bold" fill="${style.tc(axisColor)}">${escXml(yAxisLbl)}</text>`
  );

  // Functions
  const errors: string[] = [];
  const legendItems: { label: string; color: string; dashed?: boolean }[] = [];

  parts.push(`<g clip-path="url(#${clipId})">`);
  spec.functions.forEach((fnSpec, idx) => {
    if (!fnSpec.expression.trim()) return;
    const stroke = resolveSeriesColor(idx, fnSpec.color, style);
    const dashAttr = fnSpec.dashed || (style.isGray && idx % 2 === 1) ? ' stroke-dasharray="6 4"' : '';
    try {
      const fn = compileMathExpression(fnSpec.expression);
      const samples = 260;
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
      const defFnPrefix =
        fnNotation === 'y'
          ? idx === 0
            ? 'y'
            : `y${idx + 1}`
          : idx === 0
          ? 'f(x)'
          : idx === 1
          ? 'g(x)'
          : 'h(x)';
      const rawLabel = fnSpec.label || `${defFnPrefix} = ${fnSpec.expression}`;
      const finalLabel =
        spec.cartesianFunctionNotation === 'y' && /^[a-z]\(x\)\s*=/.test(rawLabel)
          ? rawLabel.replace(/^[a-z]\(x\)\s*=/, `${idx === 0 ? 'y' : `y${idx + 1}`} =`)
          : spec.cartesianFunctionNotation === 'fx' && /^y\d*\s*=/.test(rawLabel)
          ? rawLabel.replace(/^y\d*\s*=/, `${idx === 0 ? 'f(x)' : idx === 1 ? 'g(x)' : 'h(x)'} =`)
          : rawLabel;
      legendItems.push({
        label: finalLabel,
        color: stroke,
        dashed: !!dashAttr,
      });
    } catch (e) {
      errors.push(`Erro em "${fnSpec.expression}": ${e instanceof Error ? e.message : 'inválida'}`);
    }
  });

  // Points (small=2.8, medium=3.6, large=4.5; auto-format Designation(x, y), custom dx/dy offset, halo against lines)
  const ptR =
    spec.cartesianPointSize === 'small'
      ? 2.8
      : spec.cartesianPointSize === 'medium'
      ? 3.6
      : 4.5;
  const ptStrokeW =
    spec.cartesianPointSize === 'small'
      ? 1.5
      : spec.cartesianPointSize === 'medium'
      ? 1.8
      : 2;

  spec.points.forEach((pt) => {
    const px = mapX(pt.x);
    const py = mapY(pt.y);
    const col = style.isGray ? style.inkColor : pt.color || '#B45309';
    parts.push(
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${ptR}" fill="${pt.filled ? col : style.bgColor}" stroke="${col}" stroke-width="${ptStrokeW}"/>`
    );
    const coordsStr = `(${formatTickNum(pt.x, spec.decimalPlaces)}, ${formatTickNum(pt.y, spec.decimalPlaces)})`;
    const rawLbl = (pt.label || '').trim();
    const showCoords = pt.showCoords !== false;
    let labelText = rawLbl;
    if (showCoords) {
      labelText = rawLbl
        ? /\([^)]*\)/.test(rawLbl)
          ? rawLbl
          : `${rawLbl}${coordsStr}`
        : coordsStr;
    }
    if (labelText) {
      const dx = typeof pt.labelDx === 'number' && Number.isFinite(pt.labelDx) ? pt.labelDx : 8;
      const dy = typeof pt.labelDy === 'number' && Number.isFinite(pt.labelDy) ? pt.labelDy : -8;
      const anchor = dx < -4 ? 'end' : Math.abs(dx) <= 4 ? 'middle' : 'start';
      parts.push(
        `<text x="${(px + dx).toFixed(1)}" y="${(py + dy).toFixed(1)}" text-anchor="${anchor}" font-size="${style.fs(11)}" font-weight="600" fill="${style.tc(col)}" stroke="${style.bgColor}" stroke-width="3.6" paint-order="stroke" stroke-linejoin="round">${escXml(labelText)}</text>`
      );
    }
  });
  parts.push(`</g>`);

  const customCartText = renderCustomDrawingTextsSvg(
    spec,
    { x: padL, y: padT, w: plotW, h: plotH },
    style,
    zoomCtx
  );
  if (customCartText) parts.push(customCartText);

  if (zoomCtx.active) {
    parts.push(zoomCtx.closeGroup);
    parts.push(zoomCtx.frameRect(style.frameStroke));
  }

  // Legend (stays fixed outside zoomed region, independently scaled & positioned)
  if (showLegend && legendItems.length > 0) {
    const legScale = style.legendScale;
    const legFont = style.ls(10.5);
    const sampleLen = 18 * legScale;
    const sampleStrokeW = (2.2 * Math.min(1.85, Math.max(0.75, legScale))).toFixed(2);
    const legFill = style.tc(style.inkColor);
    const rowH = 18 * legScale;
    const hasLegOffset = style.legendOffsetX !== 0 || style.legendOffsetY !== 0;

    parts.push(
      `<g data-chart-legend="true"${
        hasLegOffset
          ? ` transform="translate(${style.legendOffsetX.toFixed(1)}, ${style.legendOffsetY.toFixed(1)})"`
          : ''
      }>`
    );

    if (style.legendPos === 'right') {
      const lx = padL + plotW + 18;
      let ly = padT + 6 + legFont;
      const lineDy = legFont * 0.32;
      const textDx = sampleLen + 6 * legScale;
      legendItems.forEach((item) => {
        parts.push(
          `<line x1="${lx.toFixed(1)}" y1="${(ly - lineDy).toFixed(1)}" x2="${(lx + sampleLen).toFixed(1)}" y2="${(ly - lineDy).toFixed(1)}" stroke="${item.color}" stroke-width="${sampleStrokeW}"${item.dashed ? ' stroke-dasharray="5 3"' : ''}/>`
        );
        parts.push(
          `<text x="${(lx + textDx).toFixed(1)}" y="${ly.toFixed(1)}" font-size="${legFont}" fill="${legFill}">${escXml(item.label.slice(0, 22))}</text>`
        );
        ly += rowH;
      });
    } else if (style.legendPos === 'bottom') {
      let lx = padL;
      const ly = H - Math.max(8, Math.round(9 * Math.max(0.9, legScale)));
      const lineDy = legFont * 0.32;
      const textDx = sampleLen + 5 * legScale;
      legendItems.forEach((item) => {
        const lbl = item.label.slice(0, 22);
        parts.push(
          `<line x1="${lx.toFixed(1)}" y1="${(ly - lineDy).toFixed(1)}" x2="${(lx + sampleLen).toFixed(1)}" y2="${(ly - lineDy).toFixed(1)}" stroke="${item.color}" stroke-width="${sampleStrokeW}"${item.dashed ? ' stroke-dasharray="5 3"' : ''}/>`
        );
        parts.push(
          `<text x="${(lx + textDx).toFixed(1)}" y="${ly.toFixed(1)}" font-size="${legFont}" fill="${legFill}">${escXml(lbl)}</text>`
        );
        lx += textDx + 12 * legScale + lbl.length * (legFont * 0.56);
      });
    } else {
      const padBoxX = 8 * legScale;
      const gapX = 6 * legScale;
      const maxChars = Math.max(...legendItems.map((it) => Math.min(24, it.label.length)), 10);
      const estimatedW = padBoxX * 2 + sampleLen + gapX + maxChars * (legFont * 0.57);
      const legW = Math.min(plotW - 12, Math.max(150 * legScale, estimatedW));
      const legH = 10 * legScale + legendItems.length * rowH;
      const lx = padL + plotW - legW - 8;
      const ly = padT + 8;
      parts.push(
        `<rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${legW.toFixed(1)}" height="${legH.toFixed(1)}" rx="4" fill="${style.bgColor}" fill-opacity="0.92" stroke="${style.frameStroke}" stroke-width="1"/>`
      );
      legendItems.forEach((item, i) => {
        const iy = ly + 5 * legScale + i * rowH + legFont * 0.92;
        const lineY = iy - legFont * 0.32;
        parts.push(
          `<line x1="${(lx + padBoxX).toFixed(1)}" y1="${lineY.toFixed(1)}" x2="${(lx + padBoxX + sampleLen).toFixed(1)}" y2="${lineY.toFixed(1)}" stroke="${item.color}" stroke-width="${sampleStrokeW}"${item.dashed ? ' stroke-dasharray="5 3"' : ''}/>`
        );
        parts.push(
          `<text x="${(lx + padBoxX + sampleLen + gapX).toFixed(1)}" y="${iy.toFixed(1)}" font-size="${legFont}" fill="${legFill}">${escXml(item.label.slice(0, 24))}</text>`
        );
      });
    }
    parts.push(`</g>`);
  }

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors };
}

// ============================================================================
// NUMBER LINE
// ============================================================================

function renderNumberLineSvg(spec: ChartBuilderSpec): string {
  const style = resolveChartStyle(spec);
  const notation = spec.intervalNotation || 'pt';
  const intervalCount = spec.numberLineIntervals.length;
  const baseElevation =
    typeof spec.numberLineIntervalElevation === 'number' && Number.isFinite(spec.numberLineIntervalElevation)
      ? Math.max(14, Math.min(60, spec.numberLineIntervalElevation))
      : 22;
  const ivStrokeW =
    typeof spec.numberLineIntervalStrokeWidth === 'number' && Number.isFinite(spec.numberLineIntervalStrokeWidth)
      ? Math.max(1.5, Math.min(8, spec.numberLineIntervalStrokeWidth))
      : 3.6;
  const dropStrokeW =
    typeof spec.numberLineDropStrokeWidth === 'number' && Number.isFinite(spec.numberLineDropStrokeWidth)
      ? Math.max(0.5, Math.min(4.5, spec.numberLineDropStrokeWidth))
      : 1.2;
  const dropDashAttr = spec.numberLineDropStyle === 'solid' ? '' : ' stroke-dasharray="3 2.5"';

  const setOp = spec.numberLineSetOp || 'none';
  const opResult = computeNumberLineIntervalOperation(
    spec.numberLineIntervals,
    setOp,
    notation,
    spec.decimalPlaces
  );
  const hasAboveFraction = spec.numberLineMarkers.some(
    (m) => m.position === 'above' && m.displayMode === 'fraction'
  );
  const hasBelowFraction = spec.numberLineMarkers.some(
    (m) => (m.position || 'below') === 'below' && m.displayMode === 'fraction'
  );

  const W = Math.max(400, spec.widthPx || 640);
  const topStackH =
    (spec.title ? 34 : 18) +
    baseElevation +
    Math.max(0, intervalCount - 1) * 26 +
    (hasAboveFraction ? 34 : 20);
  const bottomReserve = (opResult.formula ? 24 : 0) + (hasBelowFraction ? 78 : 58);
  const minRequiredH = Math.max(160, topStackH + bottomReserve);
  const H = Math.max(minRequiredH, Math.min(420, spec.heightPx || minRequiredH));
  const padL = 52;
  const padR = 52;
  const lineW = W - padL - padR;
  const axisY = Math.round(H - bottomReserve);
  const thickness =
    typeof spec.numberLineThickness === 'number' && spec.numberLineThickness > 0
      ? Math.max(1.2, Math.min(5, spec.numberLineThickness))
      : 2;
  const tickThick =
    typeof spec.tickThickness === 'number' && spec.tickThickness > 0
      ? Math.max(0.6, Math.min(3.5, spec.tickThickness))
      : 1.2;

  const nMin = spec.numberLineMin < spec.numberLineMax ? spec.numberLineMin : -5;
  const nMax = spec.numberLineMin < spec.numberLineMax ? spec.numberLineMax : 5;
  const step = spec.numberLineStep > 0 ? spec.numberLineStep : 1;
  const mapX = (v: number) => padL + ((v - nMin) / (nMax - nMin)) * lineW;

  const axisCol = style.inkColor;
  const uid = (spec.figureId || 'nl').replace(/[^a-zA-Z0-9_-]/g, '').slice(-10) || 'nl';
  const hatchCol = style.isGray ? style.inkColor : style.palette[2] || '#0F766E';
  const hatchId = `nlHatch-${uid}`;
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`
  );

  // Axis & per-interval colored arrowheads for left/right infinity rays
  const intervalArrowDefs = spec.numberLineIntervals
    .map((iv, idx) => {
      const col = style.isGray ? style.inkColor : iv.color || style.palette[idx % style.palette.length];
      return `
    <marker id="ivArrowR-${uid}-${idx}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${col}"/>
    </marker>
    <marker id="ivArrowL-${uid}-${idx}" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
      <path d="M 10 1 L 0 5 L 10 9 z" fill="${col}"/>
    </marker>`;
    })
    .join('');

  const nlTopY = spec.title ? 34 : 6;
  const nlZoomCtx = buildDelimitedZoomContext(
    spec,
    { x: 6, y: nlTopY, w: W - 12, h: Math.max(80, H - nlTopY - (opResult.formula ? 24 : 6)) },
    `nl-${uid}`
  );

  parts.push(`<defs>
    <pattern id="${hatchId}" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="8" stroke="${hatchCol}" stroke-opacity="0.55" stroke-width="2"/>
    </pattern>
    <marker id="nlArrowR-${uid}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${axisCol}"/>
    </marker>
    <marker id="nlArrowL-${uid}" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 10 1 L 0 5 L 10 9 z" fill="${axisCol}"/>
    </marker>${intervalArrowDefs}
  </defs>`);
  parts.push(nlZoomCtx.clipDef);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`);

  if (spec.title) {
    parts.push(
      `<text x="${style.titleAlign === 'left' ? padL : W / 2}" y="25" text-anchor="${style.titleAlign === 'left' ? 'start' : 'middle'}" font-size="${style.fs(13.5)}" font-weight="bold" fill="${style.tc(axisCol)}">${escXml(spec.title)}</text>`
    );
  }

  if (nlZoomCtx.active) parts.push(nlZoomCtx.openGroup);

  // Hatched Set-Operation Result Region (e.g., A ∩ B, A ∪ B, A \ B, A △ B)
  if (setOp !== 'none' && opResult.segments.length > 0) {
    const lowHatchH = Math.max(12, baseElevation - 2);
    const hatchMode = spec.numberLineHatchHeightMode || 'low';
    const ivScreenSpans = spec.numberLineIntervals.map((iv, idx) => {
      const loVal = Math.min(iv.from, iv.to);
      const hiVal = Math.max(iv.from, iv.to);
      return {
        bx1: iv.leftRay ? padL - 12 : mapX(Math.max(nMin, Math.min(nMax, loVal))),
        bx2: iv.rightRay ? W - padR + 12 : mapX(Math.max(nMin, Math.min(nMax, hiVal))),
        h: baseElevation + idx * 24,
      };
    });

    opResult.segments.forEach((seg) => {
      const sx1 = seg.leftRay ? padL - 12 : mapX(Math.max(nMin, Math.min(nMax, seg.from)));
      const sx2 = seg.rightRay ? W - padR + 12 : mapX(Math.max(nMin, Math.min(nMax, seg.to)));
      const rw = Math.max(2, sx2 - sx1);

      if (hatchMode === 'highest-bar' && ivScreenSpans.length > 0 && sx2 - sx1 >= 1) {
        const splitPts = new Set<number>([sx1, sx2]);
        ivScreenSpans.forEach((b) => {
          if (b.bx1 > sx1 + 0.25 && b.bx1 < sx2 - 0.25) splitPts.add(b.bx1);
          if (b.bx2 > sx1 + 0.25 && b.bx2 < sx2 - 0.25) splitPts.add(b.bx2);
        });
        const sortedXs = Array.from(splitPts).sort((a, b) => a - b);
        const slices: { x1: number; x2: number; h: number }[] = [];
        for (let i = 0; i < sortedXs.length - 1; i++) {
          const xA = sortedXs[i];
          const xB = sortedXs[i + 1];
          if (xB - xA < 0.25) continue;
          const mid = (xA + xB) / 2;
          let maxH = 0;
          ivScreenSpans.forEach((b) => {
            if (b.bx1 <= mid + 0.05 && b.bx2 >= mid - 0.05) {
              if (b.h > maxH) maxH = b.h;
            }
          });
          if (maxH > 0) {
            const prev = slices[slices.length - 1];
            if (prev && Math.abs(prev.x2 - xA) < 0.1 && Math.abs(prev.h - maxH) < 0.1) {
              prev.x2 = xB;
            } else {
              slices.push({ x1: xA, x2: xB, h: maxH });
            }
          }
        }

        // Group contiguous slices into closed stepped SVG polygons without floating above uncovered gaps
        let run: { x1: number; x2: number; h: number }[] = [];
        const flushRun = () => {
          if (run.length === 0) return;
          const cmds: string[] = [`M ${run[0].x1.toFixed(1)} ${axisY}`];
          run.forEach((sl) => {
            const topY = (axisY - sl.h).toFixed(1);
            cmds.push(`L ${sl.x1.toFixed(1)} ${topY}`, `L ${sl.x2.toFixed(1)} ${topY}`);
          });
          cmds.push(`L ${run[run.length - 1].x2.toFixed(1)} ${axisY} Z`);
          const d = cmds.join(' ');
          parts.push(`<path d="${d}" fill="${hatchCol}" fill-opacity="0.14"/>`);
          parts.push(`<path d="${d}" fill="url(#${hatchId})"/>`);
          run = [];
        };

        slices.forEach((sl) => {
          if (run.length > 0 && Math.abs(run[run.length - 1].x2 - sl.x1) > 0.25) {
            flushRun();
          }
          run.push(sl);
        });
        flushRun();
      } else {
        parts.push(
          `<rect x="${sx1.toFixed(1)}" y="${(axisY - lowHatchH).toFixed(1)}" width="${rw.toFixed(1)}" height="${lowHatchH.toFixed(1)}" fill="${hatchCol}" fill-opacity="0.14"/>`
        );
        parts.push(
          `<rect x="${sx1.toFixed(1)}" y="${(axisY - lowHatchH).toFixed(1)}" width="${rw.toFixed(1)}" height="${lowHatchH.toFixed(1)}" fill="url(#${hatchId})"/>`
        );
      }

      parts.push(
        `<line x1="${sx1.toFixed(1)}" y1="${axisY}" x2="${sx2.toFixed(1)}" y2="${axisY}" stroke="${hatchCol}" stroke-width="${(thickness + 1.4).toFixed(1)}"/>`
      );
      if (!seg.leftRay) {
        parts.push(
          `<circle cx="${sx1.toFixed(1)}" cy="${axisY}" r="4.5" fill="${seg.leftInclusive ? hatchCol : style.bgColor}" stroke="${hatchCol}" stroke-width="2"/>`
        );
      }
      if (!seg.rightRay) {
        parts.push(
          `<circle cx="${sx2.toFixed(1)}" cy="${axisY}" r="4.5" fill="${seg.rightInclusive ? hatchCol : style.bgColor}" stroke="${hatchCol}" stroke-width="2"/>`
        );
      }
    });
  }

  parts.push(
    `<line x1="${padL - 14}" y1="${axisY}" x2="${W - padR + 14}" y2="${axisY}" stroke="${axisCol}" stroke-width="${thickness}" marker-start="url(#nlArrowL-${uid})" marker-end="url(#nlArrowR-${uid})"/>`
  );

  // Graduated ruler ticks: Units (tallest), Halves (medium), Tenths (shortest) + legacy subticks
  const start = Math.ceil(nMin / step) * step;
  const nlUnits = spec.rulerShowUnits !== false;
  const nlHalves = !!spec.rulerShowHalves;
  const nlTenths = !!spec.rulerShowTenths;
  const totalSteps = (nMax - nMin) / step;

  if (nlTenths && totalSteps <= 32) {
    const subStart = Math.ceil((nMin / (step * 0.1)) - 1e-6) * (step * 0.1);
    for (let v = subStart; v <= nMax + 1e-9; v += step * 0.1) {
      const rem = Math.abs((v / step) - Math.round(v / step));
      const remHalf = Math.abs((v / step) - (Math.floor(v / step) + 0.5));
      if (rem < 0.02 || remHalf < 0.02) continue;
      const px = mapX(v);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${(axisY - 2.4).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(axisY + 2.4).toFixed(1)}" stroke="${style.mutedColor}" stroke-width="${Math.max(0.5, tickThick * 0.65).toFixed(2)}"/>`
      );
    }
  } else if (spec.numberLineShowSubticks) {
    const subs = Math.max(2, Math.min(10, spec.numberLineSubdivisions || 4));
    const subStep = step / subs;
    for (let v = start - step; v <= nMax + 1e-9; v += subStep) {
      if (v < nMin - 1e-9 || v > nMax + 1e-9) continue;
      const px = mapX(v);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${axisY - 3}" x2="${px.toFixed(1)}" y2="${axisY + 3}" stroke="${style.mutedColor}" stroke-width="${Math.max(0.6, tickThick * 0.75).toFixed(2)}"/>`
      );
    }
  }

  if (nlHalves && totalSteps <= 60) {
    for (let v = start - step + step * 0.5; v <= nMax + 1e-9; v += step) {
      if (v < nMin - 1e-9 || v > nMax + 1e-9) continue;
      const px = mapX(v);
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${(axisY - 4.6).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(axisY + 4.6).toFixed(1)}" stroke="${axisCol}" stroke-width="${Math.max(0.7, tickThick * 0.85).toFixed(2)}"/>`
      );
    }
  }

  if (nlUnits) {
    for (let v = start; v <= nMax + 1e-9; v += step) {
      const px = mapX(v);
      const isZero = Math.abs(v) < 1e-9;
      const hTick = isZero ? 9 : 7;
      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${axisY - hTick}" x2="${px.toFixed(1)}" y2="${axisY + hTick}" stroke="${axisCol}" stroke-width="${isZero ? Math.max(1.6, tickThick * 1.35) : tickThick}"/>`
      );
      parts.push(
        `<text x="${px.toFixed(1)}" y="${axisY + 24}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="${isZero ? 'bold' : 'normal'}" fill="${style.tc(style.mutedColor)}">${formatTickNum(v, spec.decimalPlaces)}</text>`
      );
    }
  }

  if (spec.numberLineUnitLabel) {
    parts.push(
      `<text x="${W - padR + 22}" y="${axisY + 4}" font-size="${style.fs(12)}" font-style="italic" font-weight="bold" fill="${style.tc(axisCol)}">${escXml(spec.numberLineUnitLabel)}</text>`
    );
  }

  spec.numberLineIntervals.forEach((iv, idx) => {
    const col = style.isGray ? style.inkColor : iv.color || style.palette[idx % style.palette.length];
    const x1 = iv.leftRay ? padL - 12 : mapX(Math.max(nMin, Math.min(nMax, iv.from)));
    const x2 = iv.rightRay ? W - padR + 12 : mapX(Math.max(nMin, Math.min(nMax, iv.to)));
    const yOff = axisY - baseElevation - idx * 24;

    // Vertical delimiter guide drops to exact axis ticks for finite endpoints
    if (!iv.leftRay) {
      parts.push(
        `<line x1="${x1.toFixed(1)}" y1="${yOff}" x2="${x1.toFixed(1)}" y2="${axisY}" stroke="${col}" stroke-opacity="0.55" stroke-width="${dropStrokeW}"${dropDashAttr}/>`
      );
    }
    if (!iv.rightRay) {
      parts.push(
        `<line x1="${x2.toFixed(1)}" y1="${yOff}" x2="${x2.toFixed(1)}" y2="${axisY}" stroke="${col}" stroke-opacity="0.55" stroke-width="${dropStrokeW}"${dropDashAttr}/>`
      );
    }

    const startMarker = iv.leftRay ? ` marker-start="url(#ivArrowL-${uid}-${idx})"` : '';
    const endMarker = iv.rightRay ? ` marker-end="url(#ivArrowR-${uid}-${idx})"` : '';
    parts.push(
      `<line x1="${x1.toFixed(1)}" y1="${yOff}" x2="${x2.toFixed(1)}" y2="${yOff}" stroke="${col}" stroke-width="${ivStrokeW}" stroke-linecap="round"${startMarker}${endMarker}/>`
    );

    if (!iv.leftRay) {
      parts.push(
        `<circle cx="${x1.toFixed(1)}" cy="${yOff}" r="5" fill="${iv.leftInclusive ? col : style.bgColor}" stroke="${col}" stroke-width="2.2"/>`
      );
    }
    if (!iv.rightRay) {
      parts.push(
        `<circle cx="${x2.toFixed(1)}" cy="${yOff}" r="5" fill="${iv.rightInclusive ? col : style.bgColor}" stroke="${col}" stroke-width="2.2"/>`
      );
    }

    const formattedLabel =
      iv.autoLabel !== false
        ? formatIntervalNotation(iv, notation, spec.decimalPlaces)
        : iv.label || formatIntervalNotation(iv, notation, spec.decimalPlaces);
    if (formattedLabel) {
      parts.push(
        `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${yOff - 9}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(col)}">${escXml(formattedLabel)}</text>`
      );
    }
  });

  // Point Markers (Text, Stacked Fraction a/b, or Decimal — positioned Above or Below)
  spec.numberLineMarkers.forEach((mk) => {
    const den = mk.fractionDen && mk.fractionDen !== 0 ? mk.fractionDen : 1;
    const rawVal =
      mk.displayMode === 'fraction' && typeof mk.fractionNum === 'number'
        ? mk.fractionNum / den
        : mk.value;
    const clamped = Math.max(nMin, Math.min(nMax, Number.isFinite(rawVal) ? rawVal : 0));
    const px = mapX(clamped);
    const col = style.isGray ? style.inkColor : mk.color || '#B45309';
    const pos = mk.position === 'above' ? 'above' : 'below';

    parts.push(
      `<circle cx="${px.toFixed(1)}" cy="${axisY}" r="5.5" fill="${mk.kind === 'open-dot' ? style.bgColor : col}" stroke="${col}" stroke-width="2.2"/>`
    );

    if (mk.displayMode === 'fraction') {
      const fNum = Math.round(mk.fractionNum ?? 1);
      const fDen = Math.max(1, Math.round(Math.abs(den)));
      const cy = pos === 'above' ? axisY - 22 : axisY + 46;
      const barW = Math.max(14, Math.max(String(Math.abs(fNum)).length, String(fDen).length) * 8 + 6);
      const sign = fNum < 0 ? '−' : '';
      const numStr = String(Math.abs(fNum));
      const denStr = String(fDen);

      parts.push(
        `<line x1="${px.toFixed(1)}" y1="${(pos === 'above' ? axisY - 7 : axisY + 7).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(pos === 'above' ? cy + 12 : cy - 15).toFixed(1)}" stroke="${col}" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="2 2"/>`
      );
      if (sign) {
        parts.push(
          `<text x="${(px - barW / 2 - 5).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" font-size="${style.fs(12)}" font-weight="bold" fill="${style.tc(col)}">${sign}</text>`
        );
      }
      parts.push(
        `<text x="${px.toFixed(1)}" y="${(cy - 3.5).toFixed(1)}" text-anchor="middle" font-size="${style.fs(11)}" font-weight="bold" fill="${style.tc(col)}">${escXml(numStr)}</text>`
      );
      parts.push(
        `<line x1="${(px - barW / 2).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(px + barW / 2).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${style.tc(col)}" stroke-width="1.5"/>`
      );
      parts.push(
        `<text x="${px.toFixed(1)}" y="${(cy + 11.5).toFixed(1)}" text-anchor="middle" font-size="${style.fs(11)}" font-weight="bold" fill="${style.tc(col)}">${escXml(denStr)}</text>`
      );
    } else {
      const decText = formatTickNum(rawVal, spec.decimalPlaces ?? 2).replace('.', ',');
      const txt =
        mk.displayMode === 'decimal'
          ? mk.label
            ? `${mk.label} (${decText})`
            : decText
          : mk.label;
      if (txt) {
        const ty = pos === 'above' ? axisY - 13 : axisY + 41;
        parts.push(
          `<text x="${px.toFixed(1)}" y="${ty}" text-anchor="middle" font-size="${style.fs(11)}" font-weight="bold" fill="${style.tc(col)}">${escXml(txt)}</text>`
        );
      }
    }
  });

  const customNlText = renderCustomDrawingTextsSvg(
    spec,
    { x: 24, y: nlTopY, w: W - 48, h: Math.max(80, H - nlTopY - (opResult.formula ? 24 : 6)) },
    style,
    nlZoomCtx
  );
  if (customNlText) parts.push(customNlText);

  if (nlZoomCtx.active) {
    parts.push(nlZoomCtx.closeGroup);
    parts.push(nlZoomCtx.frameRect(style.frameStroke));
  }

  if (opResult.formula) {
    parts.push(
      `<text x="${W / 2}" y="${H - 10}" text-anchor="middle" font-size="${style.fs(12)}" font-weight="bold" fill="${style.tc(hatchCol)}">${escXml(opResult.formula)}</text>`
    );
  }

  parts.push(`</svg>`);
  return parts.join('\n');
}

// ============================================================================
// SHARED BOUNDS & LEGEND HELPERS FOR TABULAR CHARTS
// ============================================================================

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

interface LegendItem {
  label: string;
  color: string;
  dashed?: boolean;
}

function formatLegendLabel(label: string, maxLen = 30): string {
  const s = (label || '').trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1)}…`;
}

function layoutHorizontalLegend(
  items: LegendItem[],
  startX: number,
  maxRightX: number,
  style?: Pick<ChartVisualStyle, 'legendScale' | 'ls'>
): { rows: { item: LegendItem; idx: number; x: number; row: number }[]; rowCount: number; rowHeight: number } {
  const legScale = style?.legendScale ?? 1;
  const legFont = style ? style.ls(10.5) : 10.5;
  const placed: { item: LegendItem; idx: number; x: number; row: number }[] = [];
  let lx = startX;
  let row = 0;
  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    const lbl = formatLegendLabel(it.label, 30);
    const itemW = 28 * legScale + lbl.length * (legFont * 0.58);
    if (lx > startX && lx + itemW > maxRightX) {
      row += 1;
      lx = startX;
    }
    placed.push({ item: it, idx, x: lx, row });
    lx += itemW;
  }
  return { rows: placed, rowCount: Math.max(1, row + 1), rowHeight: Math.round(16 * legScale) };
}

function renderLegendBlock(
  parts: string[],
  items: LegendItem[],
  kind: 'line' | 'swatch' | 'dot',
  style: ChartVisualStyle,
  W: number,
  H: number,
  padL: number,
  padT: number,
  plotW: number,
  hasTitle: boolean
): void {
  if (style.legendPos === 'none' || items.length === 0) return;

  const legScale = style.legendScale;
  const legFont = style.ls(10.5);
  const legFill = style.tc(style.inkColor);
  const strokeW = (2.3 * Math.min(1.85, Math.max(0.75, legScale))).toFixed(2);
  const dotR = (4.5 * legScale).toFixed(1);
  const swatchSize = 11 * legScale;
  const textBaselineOff = legFont * 0.34;
  const hasLegOffset = style.legendOffsetX !== 0 || style.legendOffsetY !== 0;

  parts.push(
    `<g data-chart-legend="true"${
      hasLegOffset
        ? ` transform="translate(${style.legendOffsetX.toFixed(1)}, ${style.legendOffsetY.toFixed(1)})"`
        : ''
    }>`
  );

  if (style.legendPos === 'right') {
    const lx = padL + plotW + 16;
    const rowH = 18 * legScale;
    let ly = padT + 6 + legFont * 0.85;
    const lineLen = 16 * legScale;
    const dotCx = lx + 6 * legScale;
    const textDx = kind === 'line' ? lineLen + 5 * legScale : swatchSize + 5 * legScale;
    items.forEach((it) => {
      if (kind === 'line') {
        parts.push(
          `<line x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(lx + lineLen).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${it.color}" stroke-width="${strokeW}"${it.dashed ? ' stroke-dasharray="5 3"' : ''}/>`
        );
      } else if (kind === 'dot') {
        parts.push(`<circle cx="${dotCx.toFixed(1)}" cy="${ly.toFixed(1)}" r="${dotR}" fill="${it.color}"/>`);
      } else {
        parts.push(`<rect x="${lx.toFixed(1)}" y="${(ly - swatchSize / 2).toFixed(1)}" width="${swatchSize.toFixed(1)}" height="${swatchSize.toFixed(1)}" rx="2" fill="${it.color}"/>`);
      }
      parts.push(
        `<text x="${(lx + textDx).toFixed(1)}" y="${(ly + textBaselineOff).toFixed(1)}" font-size="${legFont}" fill="${legFill}">${escXml(formatLegendLabel(it.label, 22))}</text>`
      );
      ly += rowH;
    });
    parts.push(`</g>`);
    return;
  }

  const layout = layoutHorizontalLegend(items, padL + 6, W - 24, style);
  const startY =
    style.legendPos === 'bottom'
      ? H - layout.rowCount * layout.rowHeight - Math.max(2, Math.round(2 * legScale))
      : hasTitle
      ? Math.round(35 + Math.max(0, legFont - 10.5) * 0.45)
      : Math.round(15 + Math.max(0, legFont - 10.5) * 0.45);
  const lineLen = 18 * legScale;

  layout.rows.forEach(({ item: it, x: lx, row }) => {
    const ly = startY + row * layout.rowHeight;
    const lbl = formatLegendLabel(it.label, 30);
    if (kind === 'line') {
      parts.push(
        `<line x1="${lx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(lx + lineLen).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${it.color}" stroke-width="${strokeW}"${it.dashed ? ' stroke-dasharray="5 3"' : ''}/>`
      );
      parts.push(
        `<text x="${(lx + lineLen + 5 * legScale).toFixed(1)}" y="${(ly + textBaselineOff).toFixed(1)}" font-size="${legFont}" fill="${legFill}">${escXml(lbl)}</text>`
      );
    } else if (kind === 'dot') {
      parts.push(`<circle cx="${(lx + 6 * legScale).toFixed(1)}" cy="${ly.toFixed(1)}" r="${dotR}" fill="${it.color}"/>`);
      parts.push(
        `<text x="${(lx + 15 * legScale).toFixed(1)}" y="${(ly + textBaselineOff).toFixed(1)}" font-size="${legFont}" fill="${legFill}">${escXml(lbl)}</text>`
      );
    } else {
      parts.push(`<rect x="${lx.toFixed(1)}" y="${(ly - swatchSize / 2).toFixed(1)}" width="${swatchSize.toFixed(1)}" height="${swatchSize.toFixed(1)}" rx="2" fill="${it.color}"/>`);
      parts.push(
        `<text x="${(lx + swatchSize + 4 * legScale).toFixed(1)}" y="${(ly + textBaselineOff).toFixed(1)}" font-size="${legFont}" fill="${legFill}">${escXml(lbl)}</text>`
      );
    }
  });
  parts.push(`</g>`);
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

// ============================================================================
// SMOOTH BEZIER HELPER FOR LINE CHARTS (Catmull-Rom -> Cubic Bezier)
// ============================================================================

function buildSmoothPath(pts: { px: number; py: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].px.toFixed(1)} ${pts[0].py.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].px.toFixed(1)} ${pts[0].py.toFixed(1)} L ${pts[1].px.toFixed(1)} ${pts[1].py.toFixed(1)}`;
  }
  const segs: string[] = [`M ${pts[0].px.toFixed(1)} ${pts[0].py.toFixed(1)}`];
  const tension = 0.22;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.px + (p2.px - p0.px) * tension;
    const cp1y = p1.py + (p2.py - p0.py) * tension;
    const cp2x = p2.px - (p3.px - p1.px) * tension;
    const cp2y = p2.py - (p3.py - p1.py) * tension;
    segs.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.px.toFixed(1)} ${p2.py.toFixed(1)}`
    );
  }
  return segs.join(' ');
}

// ============================================================================
// DATA LINE CHART
// ============================================================================

function renderDataLineSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const style = resolveChartStyle(spec);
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
  const legendItems: LegendItem[] = series.map((s, i) => ({
    label: s.label,
    color: resolveSeriesColor(i, s.color, style),
    dashed: s.dashed || (style.isGray && i % 2 === 1),
  }));
  const hLayout = layoutHorizontalLegend(legendItems, 68, W - 24, style);
  const padL = 62;
  const rightLegendW = Math.round(148 * Math.min(1.75, style.legendScale));
  const padR = style.legendPos === 'right' ? rightLegendW : 28;
  const topLegendExtra = style.legendPos === 'top' ? hLayout.rowCount * hLayout.rowHeight : 0;
  const bottomLegendExtra =
    style.legendPos === 'bottom' ? hLayout.rowCount * hLayout.rowHeight + Math.round(8 * style.legendScale) : 0;
  const padT = (spec.title ? 34 : 18) + topLegendExtra;
  const padB = 56 + bottomLegendExtra;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const mapX = (idx: number) =>
    categories.length <= 1 ? padL + plotW / 2 : padL + (idx / (categories.length - 1)) * plotW;
  const mapY = (v: number) => padT + ((bounds.max - v) / (bounds.max - bounds.min)) * plotH;
  const baselineY = Math.min(padT + plotH, Math.max(padT, mapY(Math.max(bounds.min, 0))));

  const zY = (spec.title ? 34 : 8) + topLegendExtra;
  const zH = Math.max(80, H - zY - bottomLegendExtra - 4);
  const zW = Math.max(120, W - (style.legendPos === 'right' ? rightLegendW : 8));
  const zoomCtx = buildDelimitedZoomContext(spec, { x: 4, y: zY, w: zW, h: zH }, `line-${W}-${H}`);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`,
    zoomCtx.clipDef,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`,
  ];

  parts.push(renderTitleSvg(spec, W, padL, style));

  if (zoomCtx.active) parts.push(zoomCtx.openGroup);

  if (style.plotBgColor) {
    parts.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="${style.plotBgColor}"/>`);
  }

  for (let y = bounds.min; y <= bounds.max + bounds.step * 0.001; y += bounds.step) {
    const py = mapY(y);
    if (spec.showGrid) {
      parts.push(
        `<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${style.gridStroke}" stroke-opacity="${style.gridOpacity}" stroke-width="1"${style.gridDashAttr}/>`
      );
    }
    parts.push(
      `<text x="${padL - 8}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="${style.fs(10.5)}" fill="${style.tc(style.mutedColor)}">${formatTickNum(y, spec.decimalPlaces)}</text>`
    );
  }

  parts.push(`<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="${style.inkColor}" stroke-width="1.4"/>`);
  parts.push(`<line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="${style.inkColor}" stroke-width="1.4"/>`);

  categories.forEach((cat, i) => {
    const px = mapX(i);
    parts.push(`<line x1="${px.toFixed(1)}" y1="${padT + plotH}" x2="${px.toFixed(1)}" y2="${padT + plotH + 4}" stroke="${style.inkColor}" stroke-width="1"/>`);
    parts.push(`<text x="${px.toFixed(1)}" y="${padT + plotH + 17}" text-anchor="middle" font-size="${style.fs(10.5)}" fill="${style.tc(style.mutedColor)}">${escXml(cat.slice(0, 14))}</text>`);
  });

  if (spec.xLabel) {
    parts.push(`<text x="${padL + plotW / 2}" y="${padT + plotH + 38}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(style.inkColor)}">${escXml(spec.xLabel)}</text>`);
  }
  if (spec.yLabel) {
    parts.push(`<text x="16" y="${padT + plotH / 2}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(style.inkColor)}" transform="rotate(-90 16 ${padT + plotH / 2})">${escXml(spec.yLabel)}</text>`);
  }

  const pointShape = spec.linePointShape || 'circle';
  const strokeW = spec.lineStrokeWidth && spec.lineStrokeWidth > 0 ? spec.lineStrokeWidth : 2.3;

  series.forEach((s, sIdx) => {
    const col = legendItems[sIdx].color;
    const dash = legendItems[sIdx].dashed ? ' stroke-dasharray="6 4"' : '';
    const serStrokeW = s.strokeWidth && s.strokeWidth > 0 ? s.strokeWidth : strokeW;
    const pts = categories
      .map((_, i) => {
        const val = s.values[i];
        if (!Number.isFinite(val)) return null;
        return { px: mapX(i), py: mapY(val), val };
      })
      .filter((x): x is { px: number; py: number; val: number } => !!x);

    if (pts.length > 1) {
      const d = spec.lineSmooth
        ? buildSmoothPath(pts)
        : pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.px.toFixed(1)} ${p.py.toFixed(1)}`).join(' ');
      if (spec.lineAreaFill) {
        const areaD = `${d} L ${pts[pts.length - 1].px.toFixed(1)} ${baselineY.toFixed(1)} L ${pts[0].px.toFixed(1)} ${baselineY.toFixed(1)} Z`;
        parts.push(`<path d="${areaD}" fill="${col}" fill-opacity="0.14"/>`);
      }
      parts.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${serStrokeW}"${dash}/>`);
    }
    pts.forEach((p) => {
      if (pointShape !== 'none') {
        parts.push(renderPointMarker(p.px, p.py, 4, pointShape, style.bgColor, col, 2.1, 1));
      }
      if (spec.showDataValues) {
        parts.push(
          `<text x="${p.px.toFixed(1)}" y="${(p.py - 8).toFixed(1)}" text-anchor="middle" font-size="${style.fs(9.5)}" fill="${style.tc(col)}">${escXml(formatDataVal(p.val, spec))}</text>`
        );
      }
    });
  });

  const customLineText = renderCustomDrawingTextsSvg(
    spec,
    { x: padL, y: padT, w: plotW, h: plotH },
    style,
    zoomCtx
  );
  if (customLineText) parts.push(customLineText);

  if (zoomCtx.active) {
    parts.push(zoomCtx.closeGroup);
    parts.push(zoomCtx.frameRect(style.frameStroke));
  }

  renderLegendBlock(parts, legendItems, 'line', style, W, H, padL, padT, plotW, !!spec.title);
  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

// ============================================================================
// BAR CHART (VERTICAL / HORIZONTAL + GROUPED / STACKED)
// ============================================================================

function renderBarChartSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const style = resolveChartStyle(spec);
  const categories = spec.categories && spec.categories.length > 0 ? spec.categories : ['Grupo A', 'Grupo B', 'Grupo C'];
  const series = spec.dataSeries && spec.dataSeries.length > 0 ? spec.dataSeries : [];
  if (series.length === 0) {
    return { svg: renderEmptyChartPlaceholder(spec, 'Adicione séries para o gráfico de barras.'), errors: ['Sem séries de dados'] };
  }

  const isHorizontal = spec.barOrientation === 'horizontal';
  const isStacked = !!spec.barStacked && series.length > 1;
  const barRadius = typeof spec.barRadius === 'number' ? Math.max(0, Math.min(12, spec.barRadius)) : 2;
  const widthRatio =
    typeof spec.barWidthRatio === 'number' && spec.barWidthRatio > 0
      ? Math.max(0.35, Math.min(0.92, spec.barWidthRatio))
      : 0.72;

  let autoMin = 0;
  let autoMax = 10;
  if (isStacked) {
    const posSums = categories.map((_, cIdx) =>
      series.reduce((acc, s) => acc + Math.max(0, s.values[cIdx] ?? 0), 0)
    );
    const negSums = categories.map((_, cIdx) =>
      series.reduce((acc, s) => acc + Math.min(0, s.values[cIdx] ?? 0), 0)
    );
    autoMin = Math.min(0, ...negSums);
    autoMax = Math.max(1, ...posSums);
  } else {
    const allVals = series.flatMap((s) => s.values.filter((v) => Number.isFinite(v)));
    autoMin = Math.min(0, ...(allVals.length > 0 ? allVals : [0]));
    autoMax = Math.max(1, ...(allVals.length > 0 ? allVals : [10]));
  }

  const bounds = resolveAxisBounds(
    autoMin,
    autoMax,
    true,
    spec.autoBounds,
    spec.yMin,
    spec.yMax
  );

  const W = Math.max(420, spec.widthPx || 640);
  const H = Math.max(280, spec.heightPx || 380);
  const legendItems: LegendItem[] = series.map((s, i) => ({
    label: s.label,
    color: resolveSeriesColor(i, s.color, style),
  }));

  const maxCatLen = Math.max(...categories.map((c) => c.length), 6);
  const padL = isHorizontal ? Math.min(145, Math.max(76, maxCatLen * 6.8 + 16)) : 62;
  const rightLegendW = Math.round(148 * Math.min(1.75, style.legendScale));
  const padR = style.legendPos === 'right' ? rightLegendW : 28;
  const hLayout = layoutHorizontalLegend(legendItems, padL + 6, W - 24, style);
  const topLegendExtra = style.legendPos === 'top' ? hLayout.rowCount * hLayout.rowHeight : 0;
  const bottomLegendExtra =
    style.legendPos === 'bottom' ? hLayout.rowCount * hLayout.rowHeight + Math.round(8 * style.legendScale) : 0;
  const padT = (spec.title ? 34 : 18) + topLegendExtra;
  const padB = 56 + bottomLegendExtra;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const zY = (spec.title ? 34 : 8) + topLegendExtra;
  const zH = Math.max(80, H - zY - bottomLegendExtra - 4);
  const zW = Math.max(120, W - (style.legendPos === 'right' ? rightLegendW : 8));
  const zoomCtx = buildDelimitedZoomContext(spec, { x: 4, y: zY, w: zW, h: zH }, `bar-${W}-${H}`);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`,
    zoomCtx.clipDef,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`,
  ];

  parts.push(renderTitleSvg(spec, W, padL, style));

  if (zoomCtx.active) parts.push(zoomCtx.openGroup);

  if (style.plotBgColor) {
    parts.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="${style.plotBgColor}"/>`);
  }

  if (isHorizontal) {
    const mapX = (v: number) => padL + ((v - bounds.min) / (bounds.max - bounds.min)) * plotW;
    const zeroX = Math.min(padL + plotW, Math.max(padL, mapX(0)));

    for (let x = bounds.min; x <= bounds.max + bounds.step * 0.001; x += bounds.step) {
      const px = mapX(x);
      if (spec.showGrid) {
        parts.push(
          `<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="${style.gridStroke}" stroke-opacity="${style.gridOpacity}" stroke-width="1"${style.gridDashAttr}/>`
        );
      }
      parts.push(
        `<text x="${px.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" font-size="${style.fs(10.5)}" fill="${style.tc(style.mutedColor)}">${formatTickNum(x, spec.decimalPlaces)}</text>`
      );
    }

    const rowH = plotH / categories.length;
    const innerH = rowH * widthRatio;

    categories.forEach((cat, cIdx) => {
      const centerY = padT + cIdx * rowH + rowH / 2;
      if (isStacked) {
        const barH = Math.max(8, innerH);
        const by = centerY - barH / 2;
        let posAcc = 0;
        let negAcc = 0;
        series.forEach((s, sIdx) => {
          const val = s.values[cIdx] ?? 0;
          const col = legendItems[sIdx].color;
          const fromVal = val >= 0 ? posAcc : negAcc;
          const toVal = fromVal + val;
          if (val >= 0) posAcc = toVal;
          else negAcc = toVal;
          const x1 = mapX(fromVal);
          const x2 = mapX(toVal);
          const leftX = Math.min(x1, x2);
          const w = Math.max(1, Math.abs(x2 - x1));
          parts.push(
            `<rect x="${leftX.toFixed(1)}" y="${by.toFixed(1)}" width="${w.toFixed(1)}" height="${barH.toFixed(1)}" rx="${Math.min(barRadius, 3)}" fill="${col}" fill-opacity="0.92"/>`
          );
        });
        if (spec.showDataValues !== false) {
          const tot = series.reduce((a, s) => a + (s.values[cIdx] ?? 0), 0);
          parts.push(
            `<text x="${(mapX(posAcc) + 5).toFixed(1)}" y="${(centerY + 3.5).toFixed(1)}" text-anchor="start" font-size="${style.fs(9.5)}" font-weight="600" fill="${style.tc(style.inkColor)}">${escXml(formatDataVal(tot, spec))}</text>`
          );
        }
      } else {
        const barH = Math.max(6, innerH / Math.max(1, series.length) - 2);
        const groupTop = padT + cIdx * rowH + (rowH - barH * series.length - Math.max(0, series.length - 1) * 3) / 2;
        series.forEach((s, sIdx) => {
          const val = s.values[cIdx] ?? 0;
          const col = legendItems[sIdx].color;
          const by = groupTop + sIdx * (barH + 3);
          const valX = mapX(val);
          const leftX = Math.min(valX, zeroX);
          const bw = Math.max(1, Math.abs(valX - zeroX));
          parts.push(
            `<rect x="${leftX.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH.toFixed(1)}" rx="${barRadius}" fill="${col}" fill-opacity="0.9"/>`
          );
          if (spec.showDataValues !== false) {
            const labelX = val >= 0 ? leftX + bw + 5 : leftX - 5;
            const anchor = val >= 0 ? 'start' : 'end';
            parts.push(
              `<text x="${labelX.toFixed(1)}" y="${(by + barH / 2 + 3.5).toFixed(1)}" text-anchor="${anchor}" font-size="${style.fs(9.5)}" fill="${style.tc(style.mutedColor)}">${escXml(formatDataVal(val, spec))}</text>`
            );
          }
        });
      }
      parts.push(
        `<text x="${padL - 8}" y="${(centerY + 3.5).toFixed(1)}" text-anchor="end" font-size="${style.fs(10.5)}" fill="${style.tc(style.inkColor)}">${escXml(cat.slice(0, 18))}</text>`
      );
    });

    parts.push(`<line x1="${zeroX.toFixed(1)}" y1="${padT}" x2="${zeroX.toFixed(1)}" y2="${padT + plotH}" stroke="${style.inkColor}" stroke-width="1.4"/>`);
    parts.push(`<line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="${style.inkColor}" stroke-width="1.4"/>`);

    if (spec.yLabel) {
      parts.push(`<text x="${padL + plotW / 2}" y="${padT + plotH + 38}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(style.inkColor)}">${escXml(spec.yLabel)}</text>`);
    }
  } else {
    const mapY = (v: number) => padT + ((bounds.max - v) / (bounds.max - bounds.min)) * plotH;
    const zeroY = Math.min(padT + plotH, Math.max(padT, mapY(0)));

    for (let y = bounds.min; y <= bounds.max + bounds.step * 0.001; y += bounds.step) {
      const py = mapY(y);
      if (spec.showGrid) {
        parts.push(
          `<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${style.gridStroke}" stroke-opacity="${style.gridOpacity}" stroke-width="1"${style.gridDashAttr}/>`
        );
      }
      parts.push(
        `<text x="${padL - 8}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="${style.fs(10.5)}" fill="${style.tc(style.mutedColor)}">${formatTickNum(y, spec.decimalPlaces)}</text>`
      );
    }

    const groupW = plotW / categories.length;
    const innerW = groupW * widthRatio;

    categories.forEach((cat, cIdx) => {
      const center = padL + cIdx * groupW + groupW / 2;
      if (isStacked) {
        const barW = Math.max(12, innerW);
        const bx = center - barW / 2;
        let posAcc = 0;
        let negAcc = 0;
        series.forEach((s, sIdx) => {
          const val = s.values[cIdx] ?? 0;
          const col = legendItems[sIdx].color;
          const fromVal = val >= 0 ? posAcc : negAcc;
          const toVal = fromVal + val;
          if (val >= 0) posAcc = toVal;
          else negAcc = toVal;
          const y1 = mapY(fromVal);
          const y2 = mapY(toVal);
          const topY = Math.min(y1, y2);
          const barH = Math.max(1, Math.abs(y2 - y1));
          parts.push(
            `<rect x="${bx.toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${Math.min(barRadius, 3)}" fill="${col}" fill-opacity="0.92"/>`
          );
        });
        if (spec.showDataValues !== false) {
          const tot = series.reduce((a, s) => a + (s.values[cIdx] ?? 0), 0);
          parts.push(
            `<text x="${center.toFixed(1)}" y="${(mapY(posAcc) - 5).toFixed(1)}" text-anchor="middle" font-size="${style.fs(9.5)}" font-weight="600" fill="${style.tc(style.inkColor)}">${escXml(formatDataVal(tot, spec))}</text>`
          );
        }
      } else {
        const barW = Math.max(8, innerW / Math.max(1, series.length) - 2);
        const groupStart = padL + cIdx * groupW + (groupW - barW * series.length - Math.max(0, series.length - 1) * 3) / 2;
        series.forEach((s, sIdx) => {
          const val = s.values[cIdx] ?? 0;
          const col = legendItems[sIdx].color;
          const bx = groupStart + sIdx * (barW + 3);
          const valY = mapY(val);
          const topY = Math.min(valY, zeroY);
          const barH = Math.max(1, Math.abs(valY - zeroY));
          parts.push(
            `<rect x="${bx.toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${barRadius}" fill="${col}" fill-opacity="0.9"/>`
          );
          if (spec.showDataValues !== false) {
            parts.push(
              `<text x="${(bx + barW / 2).toFixed(1)}" y="${(val >= 0 ? topY - 4 : topY + barH + 11).toFixed(1)}" text-anchor="middle" font-size="${style.fs(9.5)}" fill="${style.tc(style.mutedColor)}">${escXml(formatDataVal(val, spec))}</text>`
            );
          }
        });
      }
      parts.push(
        `<text x="${center.toFixed(1)}" y="${padT + plotH + 17}" text-anchor="middle" font-size="${style.fs(10.5)}" fill="${style.tc(style.inkColor)}">${escXml(cat.slice(0, 15))}</text>`
      );
    });

    parts.push(`<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="${style.inkColor}" stroke-width="1.4"/>`);
    parts.push(`<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${padL + plotW}" y2="${zeroY.toFixed(1)}" stroke="${style.inkColor}" stroke-width="1.4"/>`);

    if (spec.xLabel) {
      parts.push(`<text x="${padL + plotW / 2}" y="${padT + plotH + 38}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(style.inkColor)}">${escXml(spec.xLabel)}</text>`);
    }
    if (spec.yLabel) {
      parts.push(`<text x="16" y="${padT + plotH / 2}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(style.inkColor)}" transform="rotate(-90 16 ${padT + plotH / 2})">${escXml(spec.yLabel)}</text>`);
    }
  }

  const customBarText = renderCustomDrawingTextsSvg(
    spec,
    { x: padL, y: padT, w: plotW, h: plotH },
    style,
    zoomCtx
  );
  if (customBarText) parts.push(customBarText);

  if (zoomCtx.active) {
    parts.push(zoomCtx.closeGroup);
    parts.push(zoomCtx.frameRect(style.frameStroke));
  }

  renderLegendBlock(parts, legendItems, 'swatch', style, W, H, padL, padT, plotW, !!spec.title);
  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

// ============================================================================
// SCATTER CHART (SHAPES + OLS REGRESSION + R²)
// ============================================================================

function renderScatterChartSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const style = resolveChartStyle(spec);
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
  const legendItems: LegendItem[] = series.map((s, i) => ({
    label: s.label,
    color: resolveSeriesColor(i, s.color, style),
  }));
  const padL = 62;
  const rightLegendW = Math.round(148 * Math.min(1.75, style.legendScale));
  const padR = style.legendPos === 'right' ? rightLegendW : 28;
  const hLayout = layoutHorizontalLegend(legendItems, padL + 6, W - 24, style);
  const topLegendExtra = style.legendPos === 'top' ? hLayout.rowCount * hLayout.rowHeight : 0;
  const bottomLegendExtra =
    style.legendPos === 'bottom' ? hLayout.rowCount * hLayout.rowHeight + Math.round(8 * style.legendScale) : 0;
  const padT = (spec.title ? 34 : 18) + topLegendExtra;
  const padB = 56 + bottomLegendExtra;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const mapX = (x: number) => padL + ((x - xBounds.min) / (xBounds.max - xBounds.min)) * plotW;
  const mapY = (y: number) => padT + ((yBounds.max - y) / (yBounds.max - yBounds.min)) * plotH;

  const zY = (spec.title ? 34 : 8) + topLegendExtra;
  const zH = Math.max(80, H - zY - bottomLegendExtra - 4);
  const zW = Math.max(120, W - (style.legendPos === 'right' ? rightLegendW : 8));
  const zoomCtx = buildDelimitedZoomContext(spec, { x: 4, y: zY, w: zW, h: zH }, `scat-${W}-${H}`);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`,
    zoomCtx.clipDef,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`,
  ];

  parts.push(renderTitleSvg(spec, W, padL, style));

  if (zoomCtx.active) parts.push(zoomCtx.openGroup);

  if (style.plotBgColor) {
    parts.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="${style.plotBgColor}"/>`);
  }

  for (let x = xBounds.min; x <= xBounds.max + xBounds.step * 0.001; x += xBounds.step) {
    const px = mapX(x);
    if (spec.showGrid) {
      parts.push(`<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="${style.gridStroke}" stroke-opacity="${style.gridOpacity}" stroke-width="1"${style.gridDashAttr}/>`);
    }
    parts.push(`<text x="${px.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" font-size="${style.fs(10.5)}" fill="${style.tc(style.mutedColor)}">${formatTickNum(x, spec.decimalPlaces)}</text>`);
  }

  for (let y = yBounds.min; y <= yBounds.max + yBounds.step * 0.001; y += yBounds.step) {
    const py = mapY(y);
    if (spec.showGrid) {
      parts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${style.gridStroke}" stroke-opacity="${style.gridOpacity}" stroke-width="1"${style.gridDashAttr}/>`);
    }
    parts.push(`<text x="${padL - 8}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="${style.fs(10.5)}" fill="${style.tc(style.mutedColor)}">${formatTickNum(y, spec.decimalPlaces)}</text>`);
  }

  const clipId = `scatter-clip-${W}-${H}-${Math.round(padT)}`;
  parts.push(
    `<defs><clipPath id="${clipId}"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/></clipPath></defs>`
  );
  parts.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="${style.frameStroke}" stroke-width="1"/>`);

  const showTrend = spec.showTrendline !== false;
  const ptRadius =
    typeof spec.scatterPointRadius === 'number' && spec.scatterPointRadius > 0
      ? Math.max(2.5, Math.min(10, spec.scatterPointRadius))
      : 4.8;
  const ptShape = spec.scatterPointShape || 'circle';

  const regressionAnnotations: { label: string; color: string }[] = [];

  series.forEach((s, idx) => {
    const pts = s.xyPoints || [];
    const col = legendItems[idx].color;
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
        const meanY = sy / n;
        const ssTot = pts.reduce((a, p) => a + Math.pow(p.y - meanY, 2), 0);
        const ssRes = pts.reduce((a, p) => a + Math.pow(p.y - (slope * p.x + intercept), 2), 0);
        const r2 = ssTot > 1e-12 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 1;

        const y1 = slope * xBounds.min + intercept;
        const y2 = slope * xBounds.max + intercept;
        parts.push(
          `<g clip-path="url(#${clipId})"><line x1="${mapX(xBounds.min).toFixed(1)}" y1="${mapY(y1).toFixed(1)}" x2="${mapX(xBounds.max).toFixed(1)}" y2="${mapY(y2).toFixed(1)}" stroke="${col}" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.82"/></g>`
        );
        const sign = intercept >= 0 ? '+' : '−';
        regressionAnnotations.push({
          label: `y = ${slope.toFixed(2)}x ${sign} ${Math.abs(intercept).toFixed(2)} · R² = ${r2.toFixed(3)}`,
          color: col,
        });
      }
    }
    pts.forEach((p) => {
      const px = mapX(p.x);
      const py = mapY(p.y);
      parts.push(renderPointMarker(px, py, ptRadius, ptShape, col, style.bgColor, 1.1, 0.86));
    });
  });

  if (spec.scatterShowRegressionEq && regressionAnnotations.length > 0) {
    const boxW = 212;
    const boxH = 12 + regressionAnnotations.length * 16;
    const bx = padL + 10;
    const by = padT + 10;
    parts.push(
      `<rect x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="4" fill="${style.bgColor}" fill-opacity="0.92" stroke="${style.frameStroke}" stroke-width="1"/>`
    );
    regressionAnnotations.forEach((reg, idx) => {
      parts.push(
        `<text x="${bx + 8}" y="${by + 15 + idx * 16}" font-size="${style.fs(10)}" font-weight="600" fill="${style.tc(reg.color)}">${escXml(reg.label)}</text>`
      );
    });
  }

  if (spec.xLabel) {
    parts.push(`<text x="${padL + plotW / 2}" y="${padT + plotH + 38}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(style.inkColor)}">${escXml(spec.xLabel)}</text>`);
  }
  if (spec.yLabel) {
    parts.push(`<text x="16" y="${padT + plotH / 2}" text-anchor="middle" font-size="${style.fs(11.5)}" font-weight="600" fill="${style.tc(style.inkColor)}" transform="rotate(-90 16 ${padT + plotH / 2})">${escXml(spec.yLabel)}</text>`);
  }

  const customScatterText = renderCustomDrawingTextsSvg(
    spec,
    { x: padL, y: padT, w: plotW, h: plotH },
    style,
    zoomCtx
  );
  if (customScatterText) parts.push(customScatterText);

  if (zoomCtx.active) {
    parts.push(zoomCtx.closeGroup);
    parts.push(zoomCtx.frameRect(style.frameStroke));
  }

  renderLegendBlock(parts, legendItems, 'dot', style, W, H, padL, padT, plotW, !!spec.title);

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

// ============================================================================
// PIE & DONUT CHART (PIZZA COMPLETA / ANEL)
// ============================================================================

interface ComputedSlice {
  slice: PieSliceSpec;
  color: string;
  value: number;
  pct: number;
  startRad: number;
  endRad: number;
  midRad: number;
  labelText: string;
}

function buildPieLabelText(
  slice: PieSliceSpec,
  pct: number,
  spec: ChartBuilderSpec
): string {
  const mode = spec.pieLabelMode || 'label-percent';
  if (mode === 'none') return '';
  const pctStr = `${pct.toFixed(1)}%`;
  const valStr = formatDataVal(slice.value, spec);
  switch (mode) {
    case 'percent':
      return pctStr;
    case 'value':
      return valStr;
    case 'label-value':
      return `${slice.label}: ${valStr}`;
    case 'all':
      return `${slice.label} · ${valStr} (${pctStr})`;
    case 'label-percent':
    default:
      return `${slice.label} (${pctStr})`;
  }
}

function renderPieChartSvg(spec: ChartBuilderSpec): { svg: string; errors: string[] } {
  const style = resolveChartStyle(spec);
  const rawSlices = (spec.pieSlices || []).filter((s) => Number.isFinite(s.value) && s.value > 0);
  if (rawSlices.length === 0) {
    return {
      svg: renderEmptyChartPlaceholder(
        spec,
        'Adicione pelo menos uma fatia com valor positivo (> 0).'
      ),
      errors: ['Sem fatias válidas (> 0)'],
    };
  }

  const sorted = [...rawSlices];
  if (spec.pieSortMode === 'desc') sorted.sort((a, b) => b.value - a.value);
  else if (spec.pieSortMode === 'asc') sorted.sort((a, b) => a.value - b.value);

  const total = sorted.reduce((acc, s) => acc + s.value, 0);
  if (total <= 0) {
    return {
      svg: renderEmptyChartPlaceholder(spec, 'Soma dos valores das fatias deve ser positiva.'),
      errors: ['Soma zero'],
    };
  }

  const W = Math.max(420, spec.widthPx || 640);
  const H = Math.max(300, spec.heightPx || 400);

  const innerRatio =
    typeof spec.donutInnerRatio === 'number' && Number.isFinite(spec.donutInnerRatio)
      ? Math.max(0, Math.min(0.78, spec.donutInnerRatio))
      : 0;
  const startDeg =
    typeof spec.pieStartAngleDeg === 'number' && Number.isFinite(spec.pieStartAngleDeg)
      ? spec.pieStartAngleDeg
      : -90;
  const padAngleDeg =
    sorted.length > 1 && typeof spec.piePadAngleDeg === 'number' && Number.isFinite(spec.piePadAngleDeg)
      ? Math.max(0, Math.min(8, spec.piePadAngleDeg))
      : 0;
  const strokeColor = spec.pieStrokeColor || style.bgColor;
  const strokeWidth =
    typeof spec.pieStrokeWidth === 'number' && Number.isFinite(spec.pieStrokeWidth)
      ? Math.max(0, Math.min(5, spec.pieStrokeWidth))
      : 2;
  const explodeDist =
    typeof spec.pieExplodeDistance === 'number' && Number.isFinite(spec.pieExplodeDistance)
      ? Math.max(4, Math.min(28, spec.pieExplodeDistance))
      : 14;
  const labelPos = spec.pieLabelPosition === 'inside' ? 'inside' : 'outside';
  const showOutsideLabels = labelPos === 'outside' && spec.pieLabelMode !== 'none';

  const legendItems: LegendItem[] = sorted.map((s, idx) => ({
    label: s.label,
    color: resolveSeriesColor(idx, s.color, style),
  }));

  const hasRightLegend = style.legendPos === 'right';
  const rightLegendW = hasRightLegend ? Math.round(176 * Math.min(1.75, style.legendScale)) : 0;
  const hLayout = layoutHorizontalLegend(legendItems, 24, W - 24, style);
  const topLegendH = style.legendPos === 'top' ? hLayout.rowCount * hLayout.rowHeight + 4 : 0;
  const bottomLegendH =
    style.legendPos === 'bottom' ? hLayout.rowCount * hLayout.rowHeight + Math.round(10 * style.legendScale) : 0;

  const padT = (spec.title ? 38 : 16) + topLegendH;
  const padB = 18 + bottomLegendH;
  const availW = W - rightLegendW - 24;
  const availH = H - padT - padB;

  const hasAnyExplode = sorted.some((s) => s.exploded);
  const outerLabelPad = showOutsideLabels ? Math.min(availW * 0.24, 118) : 14;
  const maxRByW = (availW - outerLabelPad * 2) / 2;
  const maxRByH = (availH - (showOutsideLabels ? 36 : 16)) / 2;
  const outerR = Math.max(48, Math.min(maxRByW, maxRByH) - (hasAnyExplode ? explodeDist * 0.45 : 0));
  const innerR = outerR * innerRatio;

  const cx = 12 + availW / 2;
  const cy = padT + availH / 2;

  const zY = (spec.title ? 34 : 8) + topLegendH;
  const zH = Math.max(80, H - zY - bottomLegendH - 6);
  const zW = Math.max(120, W - (hasRightLegend ? rightLegendW : 12));
  const zoomCtx = buildDelimitedZoomContext(spec, { x: 6, y: zY, w: zW, h: zH }, `pie-${W}-${H}`);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`,
    zoomCtx.clipDef,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`,
  ];

  parts.push(renderTitleSvg(spec, W, 24, style));

  if (zoomCtx.active) parts.push(zoomCtx.openGroup);

  let curAngleRad = (startDeg * Math.PI) / 180;
  const padRad = (padAngleDeg * Math.PI) / 180;
  const computed: ComputedSlice[] = [];

  sorted.forEach((slice, idx) => {
    const frac = slice.value / total;
    const sweepRad = frac * Math.PI * 2;
    const effectivePad = sorted.length > 1 ? Math.min(padRad, sweepRad * 0.35) : 0;
    const startRad = curAngleRad + effectivePad / 2;
    const endRad = curAngleRad + sweepRad - effectivePad / 2;
    const midRad = curAngleRad + sweepRad / 2;
    curAngleRad += sweepRad;

    const col = legendItems[idx].color;
    const dx = slice.exploded ? Math.cos(midRad) * explodeDist : 0;
    const dy = slice.exploded ? Math.sin(midRad) * explodeDist : 0;
    const scx = cx + dx;
    const scy = cy + dy;

    if (sorted.length === 1 || endRad - startRad >= Math.PI * 2 - 0.002) {
      if (innerR > 1) {
        const d = [
          `M ${(scx + outerR).toFixed(2)} ${scy.toFixed(2)}`,
          `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 1 0 ${(scx - outerR).toFixed(2)} ${scy.toFixed(2)}`,
          `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 1 0 ${(scx + outerR).toFixed(2)} ${scy.toFixed(2)}`,
          `M ${(scx + innerR).toFixed(2)} ${scy.toFixed(2)}`,
          `A ${innerR.toFixed(2)} ${innerR.toFixed(2)} 0 1 1 ${(scx - innerR).toFixed(2)} ${scy.toFixed(2)}`,
          `A ${innerR.toFixed(2)} ${innerR.toFixed(2)} 0 1 1 ${(scx + innerR).toFixed(2)} ${scy.toFixed(2)} Z`,
        ].join(' ');
        parts.push(
          `<path d="${d}" fill="${col}" fill-rule="evenodd" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>`
        );
      } else {
        parts.push(
          `<circle cx="${scx.toFixed(2)}" cy="${scy.toFixed(2)}" r="${outerR.toFixed(2)}" fill="${col}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>`
        );
      }
    } else {
      const largeArc = endRad - startRad > Math.PI ? 1 : 0;
      const ox1 = scx + outerR * Math.cos(startRad);
      const oy1 = scy + outerR * Math.sin(startRad);
      const ox2 = scx + outerR * Math.cos(endRad);
      const oy2 = scy + outerR * Math.sin(endRad);

      let d: string;
      if (innerR > 1) {
        const ix2 = scx + innerR * Math.cos(endRad);
        const iy2 = scy + innerR * Math.sin(endRad);
        const ix1 = scx + innerR * Math.cos(startRad);
        const iy1 = scy + innerR * Math.sin(startRad);
        d = [
          `M ${ox1.toFixed(2)} ${oy1.toFixed(2)}`,
          `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 ${largeArc} 1 ${ox2.toFixed(2)} ${oy2.toFixed(2)}`,
          `L ${ix2.toFixed(2)} ${iy2.toFixed(2)}`,
          `A ${innerR.toFixed(2)} ${innerR.toFixed(2)} 0 ${largeArc} 0 ${ix1.toFixed(2)} ${iy1.toFixed(2)}`,
          'Z',
        ].join(' ');
      } else {
        d = [
          `M ${scx.toFixed(2)} ${scy.toFixed(2)}`,
          `L ${ox1.toFixed(2)} ${oy1.toFixed(2)}`,
          `A ${outerR.toFixed(2)} ${outerR.toFixed(2)} 0 ${largeArc} 1 ${ox2.toFixed(2)} ${oy2.toFixed(2)}`,
          'Z',
        ].join(' ');
      }
      parts.push(
        `<path d="${d}" fill="${col}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>`
      );
    }

    computed.push({
      slice,
      color: col,
      value: slice.value,
      pct: frac * 100,
      startRad,
      endRad,
      midRad,
      labelText: buildPieLabelText(slice, frac * 100, spec),
    });
  });

  // Donut center labels (optional KPI title + subtitle)
  if (innerR >= 24) {
    const centerMain = (spec.donutCenterTitle ?? '').trim();
    const centerSub = (spec.donutCenterSubtitle ?? '').trim();
    if (centerMain && centerSub) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy - 3).toFixed(1)}" text-anchor="middle" font-size="${style.fs(Math.min(18, innerR * 0.36))}" font-weight="bold" fill="${style.tc(style.inkColor)}">${escXml(centerMain)}</text>`
      );
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + style.fs(12)).toFixed(1)}" text-anchor="middle" font-size="${style.fs(Math.min(11, innerR * 0.22))}" fill="${style.tc(style.mutedColor)}">${escXml(centerSub)}</text>`
      );
    } else if (centerMain) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + 5).toFixed(1)}" text-anchor="middle" font-size="${style.fs(Math.min(17, innerR * 0.36))}" font-weight="bold" fill="${style.tc(style.inkColor)}">${escXml(centerMain)}</text>`
      );
    } else if (centerSub) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" font-size="${style.fs(Math.min(12, innerR * 0.24))}" fill="${style.tc(style.mutedColor)}">${escXml(centerSub)}</text>`
      );
    }
  }

  // Labels (Inside vs Outside with Anti-Collision Leader Lines)
  if (spec.pieLabelMode !== 'none') {
    if (labelPos === 'inside') {
      const labelR = innerR > 1 ? (innerR + outerR) / 2 : outerR * 0.62;
      computed.forEach((item) => {
        if (!item.labelText) return;
        const arcDeg = ((item.endRad - item.startRad) * 180) / Math.PI;
        if (arcDeg < 12 && !item.slice.exploded) return;
        const exp = item.slice.exploded ? explodeDist : 0;
        const lx = cx + (labelR + exp) * Math.cos(item.midRad);
        const ly = cy + (labelR + exp) * Math.sin(item.midRad);
        const textFill = contrastInkForHex(item.color);
        parts.push(
          `<text x="${lx.toFixed(1)}" y="${(ly + 3.5).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${style.tc(textFill)}">${escXml(item.labelText.slice(0, 22))}</text>`
        );
      });
    } else {
      interface LabelPlacement {
        item: ComputedSlice;
        ax: number;
        ay: number;
        ex: number;
        ey: number;
        side: 'left' | 'right';
      }
      const leftSide: LabelPlacement[] = [];
      const rightSide: LabelPlacement[] = [];

      computed.forEach((item) => {
        if (!item.labelText) return;
        const exp = item.slice.exploded ? explodeDist : 0;
        const cosM = Math.cos(item.midRad);
        const sinM = Math.sin(item.midRad);
        const ax = cx + (outerR + exp + 2) * cosM;
        const ay = cy + (outerR + exp + 2) * sinM;
        const elbowR = outerR + exp + 18;
        const ex = cx + elbowR * cosM;
        const ey = cy + elbowR * sinM;
        const placement: LabelPlacement = {
          item,
          ax,
          ay,
          ex,
          ey,
          side: cosM >= 0 ? 'right' : 'left',
        };
        if (placement.side === 'right') rightSide.push(placement);
        else leftSide.push(placement);
      });

      const resolveVerticalCollisions = (arr: LabelPlacement[]) => {
        arr.sort((a, b) => a.ey - b.ey);
        const minGap = style.fs(14);
        const topBound = padT + 10;
        const botBound = H - padB - 4;
        for (let i = 1; i < arr.length; i++) {
          if (arr[i].ey - arr[i - 1].ey < minGap) {
            arr[i].ey = arr[i - 1].ey + minGap;
          }
        }
        if (arr.length > 0 && arr[arr.length - 1].ey > botBound) {
          arr[arr.length - 1].ey = botBound;
          for (let i = arr.length - 2; i >= 0; i--) {
            if (arr[i + 1].ey - arr[i].ey < minGap) {
              arr[i].ey = arr[i + 1].ey - minGap;
            }
          }
        }
        arr.forEach((p) => {
          p.ey = Math.max(topBound, Math.min(botBound, p.ey));
        });
      };

      resolveVerticalCollisions(rightSide);
      resolveVerticalCollisions(leftSide);

      [...rightSide, ...leftSide].forEach((p) => {
        const isRight = p.side === 'right';
        const tx = isRight
          ? Math.max(p.ex + 12, cx + outerR + 28)
          : Math.min(p.ex - 12, cx - outerR - 28);
        const textAnchor = isRight ? 'start' : 'end';
        const textX = isRight ? tx + 4 : tx - 4;
        parts.push(
          `<polyline points="${p.ax.toFixed(1)},${p.ay.toFixed(1)} ${p.ex.toFixed(1)},${p.ey.toFixed(1)} ${tx.toFixed(1)},${p.ey.toFixed(1)}" fill="none" stroke="${p.item.color}" stroke-width="1.25" opacity="0.85"/>`
        );
        parts.push(
          `<text x="${textX.toFixed(1)}" y="${(p.ey + 3.5).toFixed(1)}" text-anchor="${textAnchor}" font-size="${style.fs(10.2)}" font-weight="600" fill="${style.tc(style.inkColor)}">${escXml(p.item.labelText.slice(0, 28))}</text>`
        );
      });
    }
  }

  const customPieText = renderCustomDrawingTextsSvg(
    spec,
    { x: 12, y: padT, w: availW, h: availH },
    style,
    zoomCtx
  );
  if (customPieText) parts.push(customPieText);

  if (zoomCtx.active) {
    parts.push(zoomCtx.closeGroup);
    parts.push(zoomCtx.frameRect(style.frameStroke));
  }

  // Legend (stays fixed outside zoomed region, independently scaled & positioned)
  if (style.legendPos === 'right') {
    const legScale = style.legendScale;
    const legFont = style.ls(10.2);
    const swatchSize = 11 * legScale;
    const rowH = 19 * legScale;
    const lx = W - rightLegendW + 8;
    let ly = padT + 6 + legFont * 0.85;
    const hasLegOffset = style.legendOffsetX !== 0 || style.legendOffsetY !== 0;
    parts.push(
      `<g data-chart-legend="true"${
        hasLegOffset
          ? ` transform="translate(${style.legendOffsetX.toFixed(1)}, ${style.legendOffsetY.toFixed(1)})"`
          : ''
      }>`
    );
    computed.forEach((c) => {
      parts.push(`<rect x="${lx.toFixed(1)}" y="${(ly - swatchSize / 2).toFixed(1)}" width="${swatchSize.toFixed(1)}" height="${swatchSize.toFixed(1)}" rx="2" fill="${c.color}"/>`);
      parts.push(
        `<text x="${(lx + swatchSize + 5 * legScale).toFixed(1)}" y="${(ly + legFont * 0.34).toFixed(1)}" font-size="${legFont}" fill="${style.tc(style.inkColor)}">${escXml(`${formatLegendLabel(c.slice.label, 20)} (${c.pct.toFixed(0)}%)`)}</text>`
      );
      ly += rowH;
    });
    parts.push(`</g>`);
  } else if (style.legendPos === 'top' || style.legendPos === 'bottom') {
    renderLegendBlock(parts, legendItems, 'swatch', style, W, H, 18, padT, W - 36, !!spec.title);
  }

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

function renderEmptyChartPlaceholder(spec: ChartBuilderSpec, msg: string): string {
  const style = resolveChartStyle(spec);
  const W = Math.max(420, spec.widthPx || 640);
  const H = 260;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="${style.bgColor}" stroke="${style.frameStroke}"/><text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="${style.tc(style.mutedColor)}">${escXml(msg)}</text></svg>`;
}

function parseLocaleFloat(raw: string | undefined, allowCommaDecimal: boolean): number {
  if (!raw) return NaN;
  const cleaned = allowCommaDecimal ? raw.trim().replace(',', '.') : raw.trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function parseTabularCsvToChartData(
  csvText: string,
  kind: 'line' | 'bar' | 'scatter' | 'pie'
): { categories: string[]; dataSeries: ChartDataSeries[]; pieSlices?: PieSliceSpec[] } {
  const lines = (csvText || '')
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { categories: [], dataSeries: [], pieSlices: [] };
  }

  const usesSemiOrTab = lines[0].includes(';') || lines[0].includes('\t');
  const sep = lines[0].includes('\t') ? '\t' : usesSemiOrTab ? ';' : ',';
  const rows = lines.map((r) => r.split(sep).map((c) => c.trim()));
  const allowCommaDecimal = sep !== ',';

  const header = rows[0];
  const body = rows.slice(1);
  const pal = CHART_COLOR_PALETTES.editorial.colors;

  if (kind === 'pie') {
    const slices: PieSliceSpec[] = body
      .map((r, idx) => {
        const val = parseLocaleFloat(r[1], allowCommaDecimal);
        return {
          id: `sl-${idx + 1}`,
          label: r[0] || `Fatia ${idx + 1}`,
          value: Number.isFinite(val) && val > 0 ? val : 0,
          color: pal[idx % pal.length],
        };
      })
      .filter((s) => s.value > 0);
    return { categories: [], dataSeries: [], pieSlices: slices };
  }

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
          color: pal[0],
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
      color: pal[(col - 1) % pal.length],
      values: body.map((r) => {
        const n = parseLocaleFloat(r[col], allowCommaDecimal);
        return Number.isFinite(n) ? n : 0;
      }),
    });
  }
  return { categories, dataSeries };
}

export function createDefaultChartSpec(
  kind: ChartKind = 'cartesian',
  locale: 'pt' | 'en' = 'pt'
): ChartBuilderSpec {
  const en = locale === 'en';
  const defaultTitle =
    kind === 'cartesian'
      ? en
        ? 'Quadratic and Linear Function Plot'
        : 'Gráfico da Função Quadrática e Linear'
      : kind === 'number-line'
      ? en
        ? 'Interval on the Real Line'
        : 'Intervalo na Reta Real'
      : kind === 'line'
      ? en
        ? 'Longitudinal Indicator Trend'
        : 'Evolução Longitudinal dos Indicadores'
      : kind === 'bar'
      ? en
        ? 'Comparison by Category / Group'
        : 'Comparação por Categoria / Grupo'
      : kind === 'pie'
      ? en
        ? 'Percentage Breakdown by Category'
        : 'Distribuição Percentual por Categoria'
      : kind === 'fractions'
      ? en
        ? 'Graphical Fraction Representation'
        : 'Representação Gráfica de Fração'
      : kind === 'sets'
      ? en
        ? 'Venn Diagram & Set Operations'
        : 'Diagrama de Venn e Operações de Conjuntos'
      : en
      ? 'Scatter Plot (X vs. Y)'
      : 'Dispersão entre Variáveis X e Y';

  const defaultCaption =
    kind === 'cartesian'
      ? en
        ? 'Cartesian representation of f(x) and g(x)'
        : 'Representação cartesiana de f(x) e g(x)'
      : kind === 'number-line'
      ? en
        ? 'Geometric representation of intervals in ℝ'
        : 'Representação geométrica de intervalos em ℝ'
      : kind === 'line'
      ? en
        ? 'Time series of observed indicators'
        : 'Série temporal de indicadores observados'
      : kind === 'bar'
      ? en
        ? 'Comparative distribution across analyzed groups'
        : 'Distribuição comparativa entre grupos analisados'
      : kind === 'pie'
      ? en
        ? 'Proportional composition of the analyzed sample'
        : 'Composição proporcional da amostra analisada'
      : kind === 'fractions'
      ? en
        ? 'Visual model of proper or improper fraction'
        : 'Modelo visual de fração própria ou imprópria'
      : kind === 'sets'
      ? en
        ? 'Representation of sets and operations in a Venn diagram'
        : 'Representação de conjuntos e operações em diagrama de Venn'
      : en
      ? 'Scatter diagram with linear trendline'
      : 'Diagrama de dispersão com tendência linear';

  const pal = CHART_COLOR_PALETTES.editorial.colors;

  return {
    kind,
    figureId: `fig-${Date.now().toString(36)}`,
    title: defaultTitle,
    caption: defaultCaption,
    sourceNote: en ? 'Own elaboration' : 'Elaboração própria',
    widthPx: 640,
    heightPx: kind === 'number-line' ? 210 : kind === 'fractions' ? 300 : 390,
    chartZoom: 1,
    chartPanX: 0,
    chartPanY: 0,
    themeStyle: 'editorial-color',
    colorPaletteId: 'editorial',
    fontFamily: 'serif',
    fontScale: 1,
    legendScale: 1,
    legendOffsetX: 0,
    legendOffsetY: 0,
    textColorMode: 'default',
    textColor: '#0F172A',
    backgroundColor: '#FFFFFF',
    plotBackgroundColor: 'transparent',
    titleAlign: 'center',
    gridStyle: 'solid',
    gridOpacity: 0.9,
    legendPosition: kind === 'pie' ? 'bottom' : 'top',
    customTexts: [],
    customArrows: [],
    showGrid: true,
    showAxisArrows: true,
    xMin: -5,
    xMax: 5,
    yMin: -4,
    yMax: 8,
    xStep: 1,
    yStep: 1,
    xLabel:
      kind === 'line'
        ? en
          ? 'Period'
          : 'Período'
        : kind === 'bar'
        ? en
          ? 'Categories'
          : 'Categorias'
        : kind === 'scatter'
        ? en
          ? 'Variable X'
          : 'Variável X'
        : 'x',
    yLabel:
      kind === 'scatter'
        ? en
          ? 'Variable Y'
          : 'Variável Y'
        : kind === 'cartesian'
        ? 'f(x)'
        : en
        ? 'Value'
        : 'Valor',
    functions: [
      { id: 'fn-1', expression: '0.5*x^2 - 1', label: 'f(x) = 0.5x² - 1', color: pal[0], strokeWidth: 2.3 },
      { id: 'fn-2', expression: 'x + 1', label: 'g(x) = x + 1', color: pal[1], strokeWidth: 2, dashed: true },
    ],
    points: [
      { id: 'pt-1', x: -1, y: 0, label: 'A', showCoords: true, labelDx: 8, labelDy: -8, filled: true, color: '#0F172A' },
      { id: 'pt-2', x: 2, y: 3, label: 'P', showCoords: true, labelDx: 8, labelDy: -8, filled: true, color: pal[1] },
    ],
    categories: ['2021', '2022', '2023', '2024', '2025'],
    dataSeries:
      kind === 'scatter'
        ? [
            {
              id: 'ser-1',
              label: en ? 'Observed sample' : 'Amostra observada',
              color: pal[0],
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
              label: en ? 'Experimental Group' : 'Grupo Experimental',
              color: pal[0],
              values: [42, 51, 63, 74, 82],
              strokeWidth: 2.5,
            },
            {
              id: 'ser-2',
              label: en ? 'Control Group' : 'Grupo Controlo',
              color: pal[1],
              values: [40, 44, 48, 52, 55],
              dashed: true,
              strokeWidth: 2.2,
            },
          ],
    pieSlices: [
      { id: 'sl-1', label: en ? 'Higher Education' : 'Ensino Superior', value: 42, color: pal[0] },
      { id: 'sl-2', label: en ? 'Applied Research' : 'Investigação Aplicada', value: 28, color: pal[1] },
      { id: 'sl-3', label: en ? 'Continuing Education' : 'Formação Contínua', value: 18, color: pal[2] },
      { id: 'sl-4', label: en ? 'Community Outreach' : 'Extensão Comunitária', value: 12, color: pal[3] },
    ],
    pieDeclaredTotal: 100,
    donutInnerRatio: 0,
    pieStartAngleDeg: -90,
    piePadAngleDeg: 0,
    pieSortMode: 'none',
    pieLabelMode: 'label-percent',
    pieLabelPosition: 'outside',
    pieStrokeColor: '#FFFFFF',
    pieStrokeWidth: 2,
    pieExplodeDistance: 14,
    donutCenterTitle: '100%',
    donutCenterSubtitle: en ? 'Sample' : 'Amostra',
    lineSmooth: false,
    lineAreaFill: false,
    linePointShape: 'circle',
    lineStrokeWidth: 2.3,
    barOrientation: 'vertical',
    barStacked: false,
    barRadius: 2,
    barWidthRatio: 0.72,
    scatterPointRadius: 4.8,
    scatterPointShape: 'circle',
    scatterShowRegressionEq: true,
    cartesianShowFrame: true,
    cartesianShowOriginZero: false,
    cartesianShowPointCoords: true,
    cartesianPointSize: 'large',
    cartesianFunctionNotation: 'fx',
    cartesianXTickPosition: 'below',
    cartesianYTickPosition: 'left',
    cartesianTickOffset: 0,
    cartesianAspectMode: 'auto',
    cartesianAspectRatio: 1,
    axisThickness: 1.6,
    tickThickness: 1.1,
    rulerShowUnits: true,
    rulerShowHalves: false,
    rulerShowTenths: false,
    intervalNotation: 'pt',
    numberLineThickness: 2,
    numberLineShowSubticks: false,
    numberLineSubdivisions: 4,
    numberLineMin: -5,
    numberLineMax: 5,
    numberLineStep: 1,
    numberLineUnitLabel: 'ℝ',
    numberLineIntervalElevation: 24,
    numberLineIntervalStrokeWidth: 3.6,
    numberLineDropStrokeWidth: 1.2,
    numberLineDropStyle: 'dashed',
    numberLineSetOp: 'none',
    numberLineHatchHeightMode: 'low',
    numberLineMarkers: [
      {
        id: 'mk-1',
        value: -2,
        label: 'x₁ = -2',
        kind: 'closed-dot',
        color: pal[1],
        displayMode: 'text',
        fractionNum: 3,
        fractionDen: 4,
        position: 'below',
      },
    ],
    numberLineIntervals: [
      {
        id: 'iv-1',
        from: -1,
        to: 3,
        leftInclusive: false,
        rightInclusive: true,
        leftRay: false,
        rightRay: false,
        autoLabel: true,
        color: pal[0],
        label: ']-1, 3]',
      },
    ],
    fractionNumerator: 7,
    fractionDenominator: 4,
    fractionShape: 'circle',
    fractionRectLayout: 'vertical',
    fractionShowMixed: true,
    fractionShowKindBadge: true,
    fractionFillColor: pal[0],
    fractionEmptyColor: '#F1F5F9',
    fractionMode: 'single',
    fractionCompareEnabled: false,
    fractionNumerator2: 3,
    fractionDenominator2: 4,
    fractionFillColor2: pal[1],
    fractionResultColor: pal[2],
    setsDiagramMode: 'venn',
    setsCount: 2,
    setsOperation: 'intersection',
    setsUniverseLabel: 'U',
    setsLabelA: 'A',
    setsLabelB: 'B',
    setsLabelC: 'C',
    setsElementsA: '1, 2, 3, 4',
    setsElementsB: '3, 4, 5, 6',
    setsElementsC: '4, 6, 7, 8',
    setsElementsU: '9, 10',
    setsContentMode: 'elements',
    setsShowElementDots: true,
    setsShadingStyle: 'both',
    setsColorA: pal[0],
    setsColorB: pal[1],
    setsColorC: pal[2],
    setsHighlightColor: pal[0],
    setsCustomRegions: ['AB'],
    setsShowFormulaBar: true,
    setsCircleSpread: 1,
    setsOffsetX: 0,
    setsElementSpacing: 1,
    setsFunctionLabel: 'f',
    setsFunctionPairs: [
      { id: 'fp-1', from: '1', to: '3' },
      { id: 'fp-2', from: '2', to: '4' },
      { id: 'fp-3', from: '3', to: '5' },
      { id: 'fp-4', from: '4', to: '6' },
    ],
    setsFunctionShowCodomain: true,
  };
}
