import type {
  ChartBuilderSpec,
  FractionMode,
  FractionRectLayout,
  FractionShapeKind,
  IntervalNotationStandard,
  NumberLineIntervalSpec,
  NumberLineSetOp,
  SetOperationKind,
  SetRegionKey,
  VennFunctionPair,
} from '../types/editor';

export interface DiagramVisualStyle {
  isGray: boolean;
  palette: string[];
  fontCss: string;
  fontScale: number;
  fs: (px: number) => number;
  bgColor: string;
  darkCanvas: boolean;
  inkColor: string;
  mutedColor: string;
  frameStroke: string;
  titleAlign: 'center' | 'left';
  customTextColor?: string | null;
  tc?: (fallback: string) => string;
}

function resolveTextColor(style: DiagramVisualStyle, fallback: string): string {
  if (style.tc) return style.tc(fallback);
  return style.customTextColor || fallback;
}

function escXml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(v: number, decimals?: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  if (typeof decimals === 'number' && Number.isFinite(decimals)) {
    const d = Math.max(0, Math.min(4, Math.round(decimals)));
    return Number(v.toFixed(d)).toFixed(d);
  }
  return Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString();
}

function renderTitle(
  spec: ChartBuilderSpec,
  W: number,
  padL: number,
  style: DiagramVisualStyle
): string {
  if (!spec.title) return '';
  const tx = style.titleAlign === 'left' ? padL : W / 2;
  const anchor = style.titleAlign === 'left' ? 'start' : 'middle';
  return `<text x="${tx}" y="${style.fs(24)}" text-anchor="${anchor}" font-size="${style.fs(14.5)}" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">${escXml(spec.title)}</text>`;
}

export interface DelimitedZoomBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DelimitedZoomContextInfo {
  active: boolean;
  box: DelimitedZoomBox;
  zoom: number;
  panX: number;
  panY: number;
  clipDef: string;
  openGroup: string;
  closeGroup: string;
  frameRect: (stroke: string) => string;
}

export function buildDelimitedZoomContext(
  spec: Pick<ChartBuilderSpec, 'chartZoom' | 'chartPanX' | 'chartPanY'>,
  box: DelimitedZoomBox,
  uid: string
): DelimitedZoomContextInfo {
  const zoom =
    typeof spec.chartZoom === 'number' && Number.isFinite(spec.chartZoom)
      ? Math.max(0.5, Math.min(3, spec.chartZoom))
      : 1;
  const panX =
    typeof spec.chartPanX === 'number' && Number.isFinite(spec.chartPanX) ? spec.chartPanX : 0;
  const panY =
    typeof spec.chartPanY === 'number' && Number.isFinite(spec.chartPanY) ? spec.chartPanY : 0;

  if (Math.abs(zoom - 1) < 0.005 && Math.abs(panX) < 0.5 && Math.abs(panY) < 0.5) {
    return {
      active: false,
      box,
      zoom: 1,
      panX: 0,
      panY: 0,
      clipDef: '',
      openGroup: '',
      closeGroup: '',
      frameRect: () => '',
    };
  }

  const clipId = `zoomArea-${uid}`;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const clipDef = `<defs><clipPath id="${clipId}"><rect x="${box.x.toFixed(1)}" y="${box.y.toFixed(1)}" width="${box.w.toFixed(1)}" height="${box.h.toFixed(1)}"/></clipPath></defs>`;
  const openGroup = `<g clip-path="url(#${clipId})"><g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) scale(${zoom.toFixed(3)}) translate(${(-cx - panX).toFixed(1)}, ${(-cy - panY).toFixed(1)})">`;
  const closeGroup = `</g></g>`;
  const frameRect = (stroke: string) =>
    `<rect x="${box.x.toFixed(1)}" y="${box.y.toFixed(1)}" width="${box.w.toFixed(1)}" height="${box.h.toFixed(1)}" fill="none" stroke="${stroke}" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="3 3"/>`;

  return { active: true, box, zoom, panX, panY, clipDef, openGroup, closeGroup, frameRect };
}

export function renderCustomDrawingTextsSvg(
  spec: ChartBuilderSpec,
  drawingBox: DelimitedZoomBox,
  style: DiagramVisualStyle,
  zoomCtx?: DelimitedZoomContextInfo
): string {
  const items = spec.customTexts || [];
  if (items.length === 0) return '';

  const bw = Math.max(40, drawingBox.w);
  const bh = Math.max(40, drawingBox.h);
  const zCx = zoomCtx ? zoomCtx.box.x + zoomCtx.box.w / 2 : 0;
  const zCy = zoomCtx ? zoomCtx.box.y + zoomCtx.box.h / 2 : 0;

  return items
    .map((item) => {
      const rawText = item.text ?? '';
      if (!rawText.trim()) return '';
      const xPct = Number.isFinite(item.xPct) ? item.xPct : 50;
      const yPct = Number.isFinite(item.yPct) ? item.yPct : 50;
      const rot = Number.isFinite(item.rotation) ? item.rotation : 0;

      const cx = drawingBox.x + (xPct / 100) * bw;
      const cy = drawingBox.y + (yPct / 100) * bh;
      const sx = zoomCtx?.active ? zCx + (cx - zCx - zoomCtx.panX) * zoomCtx.zoom : cx;
      const sy = zoomCtx?.active ? zCy + (cy - zCy - zoomCtx.panY) * zoomCtx.zoom : cy;

      const baseSize =
        typeof item.fontSize === 'number' && Number.isFinite(item.fontSize)
          ? Math.max(8, Math.min(48, item.fontSize))
          : 13;
      const fSize = style.fs(baseSize);
      const col = resolveTextColor(style, style.isGray ? style.inkColor : item.color || style.inkColor);
      const hasBg =
        !!item.bgColor && item.bgColor !== 'none' && item.bgColor !== 'transparent';
      const useHalo = !hasBg && item.showHalo !== false;

      const lines = rawText.split(/\r?\n/);
      const lineH = fSize * 1.22;
      const totalH = lines.length * lineH;
      const firstBaseY = -totalH / 2 + fSize * 0.85;
      const maxLen = Math.max(...lines.map((l) => l.length), 1);

      const out: string[] = [];
      out.push(
        `<g data-custom-text-id="${escXml(item.id)}" data-sx="${sx.toFixed(1)}" data-sy="${sy.toFixed(1)}" data-bw="${bw.toFixed(1)}" data-bh="${bh.toFixed(1)}" transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${rot.toFixed(1)})">`
      );

      if (hasBg) {
        const rectW = Math.max(22, maxLen * fSize * 0.6 + 14);
        const rectH = totalH + 8;
        out.push(
          `<rect x="${(-rectW / 2).toFixed(1)}" y="${(-rectH / 2).toFixed(1)}" width="${rectW.toFixed(1)}" height="${rectH.toFixed(1)}" rx="4" fill="${escXml(item.bgColor!)}" fill-opacity="0.92" stroke="${col}" stroke-opacity="0.32" stroke-width="1"/>`
        );
      }

      const weightAttr = item.bold ? ' font-weight="bold"' : '';
      const styleAttr = item.italic ? ' font-style="italic"' : '';
      const haloAttr = useHalo
        ? ` stroke="${style.bgColor}" stroke-width="3.8" paint-order="stroke" stroke-linejoin="round"`
        : '';

      const tspans = lines
        .map((ln, idx) => {
          const ly = firstBaseY + idx * lineH;
          return `<tspan x="0" y="${ly.toFixed(1)}">${escXml(ln || ' ')}</tspan>`;
        })
        .join('');

      out.push(
        `<text text-anchor="middle" font-size="${fSize.toFixed(1)}" fill="${col}"${weightAttr}${styleAttr}${haloAttr}>${tspans}</text>`
      );
      out.push(`</g>`);
      return out.join('');
    })
    .filter(Boolean)
    .join('\n');
}

// ============================================================================
// 1. PORTUGUESE / BRAZILIAN INTERVAL NOTATION FORMATTER
// ============================================================================

export function formatIntervalNotation(
  iv: Pick<
    NumberLineIntervalSpec,
    'from' | 'to' | 'leftInclusive' | 'rightInclusive' | 'leftRay' | 'rightRay'
  >,
  notation: IntervalNotationStandard = 'pt',
  decimalPlaces?: number
): string {
  const isPt = notation !== 'br';
  const leftPart = iv.leftRay
    ? isPt
      ? ']-∞'
      : '(-∞'
    : `${iv.leftInclusive ? '[' : isPt ? ']' : '('}${fmtNum(iv.from, decimalPlaces)}`;

  const rightPart = iv.rightRay
    ? isPt
      ? '+∞['
      : '+∞)'
    : `${fmtNum(iv.to, decimalPlaces)}${iv.rightInclusive ? ']' : isPt ? '[' : ')'}`;

  return `${leftPart}, ${rightPart}`;
}

// ============================================================================
// 1B. NUMBER LINE INTERVAL SET OPERATIONS (EXACT 1D REAL INTERVAL ALGEBRA)
// ============================================================================

interface RealSpan {
  start: number;
  startInc: boolean;
  end: number;
  endInc: boolean;
}

function toRealSpan(iv: NumberLineIntervalSpec): RealSpan | null {
  const s = iv.leftRay ? -Infinity : iv.from;
  const e = iv.rightRay ? Infinity : iv.to;
  const sInc = iv.leftRay ? false : !!iv.leftInclusive;
  const eInc = iv.rightRay ? false : !!iv.rightInclusive;
  if (s > e) return { start: e, startInc: eInc, end: s, endInc: sInc };
  if (s === e && (!sInc || !eInc)) return null;
  return { start: s, startInc: sInc, end: e, endInc: eInc };
}

function cmpStart(a: RealSpan, b: RealSpan): number {
  if (a.start !== b.start) return a.start - b.start;
  if (a.startInc === b.startInc) return 0;
  return a.startInc ? -1 : 1;
}

function unionSpans(spans: RealSpan[]): RealSpan[] {
  if (spans.length === 0) return [];
  const sorted = [...spans].sort(cmpStart);
  const out: RealSpan[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    const last = out[out.length - 1];
    const overlapsOrTouches =
      cur.start < last.end ||
      (cur.start === last.end && (last.endInc || cur.startInc));
    if (overlapsOrTouches) {
      if (cur.end > last.end) {
        last.end = cur.end;
        last.endInc = cur.endInc;
      } else if (cur.end === last.end) {
        last.endInc = last.endInc || cur.endInc;
      }
    } else {
      out.push({ ...cur });
    }
  }
  return out;
}

function intersectTwoSpanLists(aList: RealSpan[], bList: RealSpan[]): RealSpan[] {
  const out: RealSpan[] = [];
  for (const a of aList) {
    for (const b of bList) {
      let s: number;
      let sInc: boolean;
      if (a.start > b.start) {
        s = a.start;
        sInc = a.startInc;
      } else if (b.start > a.start) {
        s = b.start;
        sInc = b.startInc;
      } else {
        s = a.start;
        sInc = a.startInc && b.startInc;
      }

      let e: number;
      let eInc: boolean;
      if (a.end < b.end) {
        e = a.end;
        eInc = a.endInc;
      } else if (b.end < a.end) {
        e = b.end;
        eInc = b.endInc;
      } else {
        e = a.end;
        eInc = a.endInc && b.endInc;
      }

      if (s < e || (s === e && sInc && eInc)) {
        out.push({ start: s, startInc: sInc, end: e, endInc: eInc });
      }
    }
  }
  return unionSpans(out);
}

function complementSpans(spans: RealSpan[]): RealSpan[] {
  const norm = unionSpans(spans);
  if (norm.length === 0) {
    return [{ start: -Infinity, startInc: false, end: Infinity, endInc: false }];
  }
  const out: RealSpan[] = [];
  let cursor = -Infinity;
  let cursorInc = false;

  for (const sp of norm) {
    if (sp.start > cursor || (sp.start === cursor && !sp.startInc && cursorInc)) {
      out.push({
        start: cursor,
        startInc: cursorInc,
        end: sp.start,
        endInc: !sp.startInc && Number.isFinite(sp.start),
      });
    }
    cursor = sp.end;
    cursorInc = !sp.endInc && Number.isFinite(sp.end);
  }
  if (cursor < Infinity) {
    out.push({
      start: cursor,
      startInc: cursorInc,
      end: Infinity,
      endInc: false,
    });
  }
  return out;
}

function spanToIntervalSpec(sp: RealSpan, color: string, idx: number): NumberLineIntervalSpec {
  return {
    id: `op-res-${idx}`,
    from: Number.isFinite(sp.start) ? sp.start : 0,
    to: Number.isFinite(sp.end) ? sp.end : 0,
    leftInclusive: sp.startInc,
    rightInclusive: sp.endInc,
    leftRay: sp.start === -Infinity,
    rightRay: sp.end === Infinity,
    autoLabel: true,
    color,
    label: '',
  };
}

export function computeNumberLineIntervalOperation(
  intervals: NumberLineIntervalSpec[],
  op: NumberLineSetOp,
  notation: IntervalNotationStandard = 'pt',
  decimalPlaces?: number
): { segments: NumberLineIntervalSpec[]; formula: string } {
  if (op === 'none' || intervals.length < 2) {
    return { segments: [], formula: '' };
  }
  const lists = intervals
    .map((iv) => {
      const sp = toRealSpan(iv);
      return sp ? [sp] : [];
    })
    .filter((l) => l.length > 0);
  if (lists.length < 2) return { segments: [], formula: '' };

  let res: RealSpan[] = [];
  let opName = '';
  const A = lists[0];
  const B = lists[1];

  switch (op) {
    case 'intersection':
      res = lists.slice(1).reduce((acc, cur) => intersectTwoSpanLists(acc, cur), A);
      opName = intervals.length > 2 ? 'Interseção' : 'A ∩ B';
      break;
    case 'union':
      res = unionSpans(lists.flat());
      opName = intervals.length > 2 ? 'Reunião' : 'A ∪ B';
      break;
    case 'diff-ab':
      res = intersectTwoSpanLists(A, complementSpans(B));
      opName = 'A \\ B';
      break;
    case 'diff-ba':
      res = intersectTwoSpanLists(B, complementSpans(A));
      opName = 'B \\ A';
      break;
    case 'sym-diff': {
      const ab = intersectTwoSpanLists(A, complementSpans(B));
      const ba = intersectTwoSpanLists(B, complementSpans(A));
      res = unionSpans([...ab, ...ba]);
      opName = 'A △ B';
      break;
    }
  }

  const resColor = intervals[0]?.color || '#0F766E';
  const segments = res.map((sp, i) => {
    const seg = spanToIntervalSpec(sp, resColor, i);
    seg.label = formatIntervalNotation(seg, notation, decimalPlaces);
    return seg;
  });

  const formulaRight =
    segments.length === 0 ? '∅' : segments.map((s) => s.label).join(' ∪ ');
  return {
    segments,
    formula: `${opName} = ${formulaRight}`,
  };
}

// ============================================================================
// 2. GRAPHICAL FRACTIONS RENDERER (PROPER & IMPROPER, CIRCLES / SQUARES / RECTS)
// ============================================================================

export function resolveRectGrid(
  den: number,
  layout: FractionRectLayout,
  shape: FractionShapeKind
): { cols: number; rows: number } {
  if (den <= 1) return { cols: 1, rows: 1 };
  if (layout === 'vertical') return { cols: den, rows: 1 };
  if (layout === 'horizontal') return { cols: 1, rows: den };

  // Rectangles should divide into equal vertical columns (never squarish 2x2 grids like 1/4)
  if (shape === 'rectangle') {
    return { cols: den, rows: 1 };
  }

  // Smart balanced textbook grid for squares
  let bestCols = den;
  let bestRows = 1;
  let bestScore = Infinity;
  const targetRatio = 1;

  for (let r = 1; r <= Math.sqrt(den); r++) {
    if (den % r === 0) {
      const c = den / r;
      const ratio = c / r;
      const score = Math.abs(ratio - targetRatio);
      if (score < bestScore) {
        bestScore = score;
        bestCols = c;
        bestRows = r;
      }
    }
  }
  return { cols: bestCols, rows: bestRows };
}

function measureStackedFractionWidth(
  numStr: string,
  denStr: string,
  fontSize: number
): number {
  const isNeg = numStr.startsWith('-');
  const cleanNum = isNeg ? numStr.slice(1) : numStr;
  const barW = Math.max(16, Math.max(cleanNum.length, denStr.length) * fontSize * 0.68 + 8);
  const signExtra = isNeg ? fontSize * 0.72 : 0;
  return barW + signExtra;
}

function renderStackedFraction(
  parts: string[],
  cx: number,
  cy: number,
  numStr: string,
  denStr: string,
  fontSize: number,
  inkColor: string
): void {
  const isNeg = numStr.startsWith('-');
  const cleanNum = isNeg ? numStr.slice(1) : numStr;
  const barW = Math.max(16, Math.max(cleanNum.length, denStr.length) * fontSize * 0.68 + 8);
  const barCx = isNeg ? cx + fontSize * 0.34 : cx;
  if (isNeg) {
    parts.push(
      `<text x="${(barCx - barW / 2 - fontSize * 0.38).toFixed(1)}" y="${(cy + fontSize * 0.32).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="bold" fill="${inkColor}">−</text>`
    );
  }
  parts.push(
    `<text x="${barCx.toFixed(1)}" y="${(cy - 5).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="bold" fill="${inkColor}">${escXml(cleanNum)}</text>`
  );
  parts.push(
    `<line x1="${(barCx - barW / 2).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(barCx + barW / 2).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${inkColor}" stroke-width="1.8"/>`
  );
  parts.push(
    `<text x="${barCx.toFixed(1)}" y="${(cy + fontSize * 0.96).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="bold" fill="${inkColor}">${escXml(denStr)}</text>`
  );
}

function classifyFractionPt(num: number, den: number): string {
  if (num === 0) return 'Fração nula';
  if (num < den) return 'Fração própria';
  if (num % den === 0) return 'Fração aparente (inteiro)';
  return 'Fração imprópria';
}

function renderFractionRow(
  parts: string[],
  opts: {
    num: number;
    den: number;
    shape: FractionShapeKind;
    rectLayout: FractionRectLayout;
    fillColor: string;
    emptyColor: string;
    showMixed: boolean;
    showKindBadge: boolean;
    boxX: number;
    boxY: number;
    boxW: number;
    boxH: number;
    style: DiagramVisualStyle;
    syncUnitsCount?: number;
    syncExprColW?: number;
  }
): void {
  const {
    num,
    den,
    shape,
    rectLayout,
    fillColor,
    emptyColor,
    showMixed,
    showKindBadge,
    boxX,
    boxY,
    boxW,
    boxH,
    style,
    syncUnitsCount,
    syncExprColW,
  } = opts;

  const totalUnits = Math.max(1, Math.min(12, num === 0 ? 1 : Math.ceil(num / den)));
  const layoutUnits = Math.max(totalUnits, syncUnitsCount || 1);
  const exprColW = syncExprColW ?? (showMixed && num > den ? 142 : 92);
  const shapesAreaW = Math.max(180, boxW - exprColW - 18);
  const shapesAreaX = boxX + exprColW + 14;

  // Compute unit grid layout (1 row up to 5 units, 2 rows if more)
  const colsPerRow = layoutUnits <= 5 ? layoutUnits : Math.ceil(layoutUnits / 2);
  const rowCount = Math.ceil(layoutUnits / colsPerRow);
  const gapX = 14;
  const gapY = 18;
  const subLabelReserve = layoutUnits > 1 ? 18 : 6;
  const cellMaxW = (shapesAreaW - gapX * (colsPerRow - 1)) / colsPerRow;
  const cellMaxH = (boxH - gapY * (rowCount - 1)) / rowCount - subLabelReserve;

  const isCircle = shape === 'circle';
  const ratio = shape === 'rectangle' ? 1.95 : 1;

  let unitW = Math.min(cellMaxW, cellMaxH * ratio);
  let unitH = unitW / ratio;
  if (unitH > cellMaxH) {
    unitH = cellMaxH;
    unitW = unitH * ratio;
  }
  const minUnitW = rowCount > 1 ? 28 : 42;
  const minUnitH = rowCount > 1 ? 26 : 34;
  unitW = Math.max(minUnitW, Math.min(200, unitW));
  unitH = Math.max(minUnitH, Math.min(156, unitH));

  // Center the shapes horizontally inside shapesArea using the actual row count of this fraction
  const actualColsPerRow = totalUnits <= 5 ? totalUnits : Math.ceil(totalUnits / 2);
  const actualRowCount = Math.ceil(totalUnits / actualColsPerRow);
  for (let u = 0; u < totalUnits; u++) {
    const r = Math.floor(u / actualColsPerRow);
    const c = u % actualColsPerRow;
    const itemsInThisRow =
      r === actualRowCount - 1 ? totalUnits - r * actualColsPerRow : actualColsPerRow;
    const thisRowW = itemsInThisRow * unitW + (itemsInThisRow - 1) * gapX;
    const rowStartX = shapesAreaX + (shapesAreaW - thisRowW) / 2;
    const rowStepH = unitH + subLabelReserve + gapY;
    const totalRowsH = actualRowCount * (unitH + subLabelReserve) + (actualRowCount - 1) * gapY;
    const startY = boxY + Math.max(0, (boxH - totalRowsH) / 2);

    const ux = rowStartX + c * (unitW + gapX);
    const uy = startY + r * rowStepH;

    if (isCircle) {
      const cx = ux + unitW / 2;
      const cy = uy + unitH / 2;
      const radius = Math.min(unitW, unitH) / 2 - 2;
      if (den === 1) {
        const isFilled = u < num;
        parts.push(
          `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="${isFilled ? fillColor : emptyColor}" stroke="${style.inkColor}" stroke-width="2"/>`
        );
      } else {
        for (let k = 0; k < den; k++) {
          const partIdx = u * den + k;
          const isFilled = partIdx < num;
          const a0 = -Math.PI / 2 + (k * 2 * Math.PI) / den;
          const a1 = -Math.PI / 2 + ((k + 1) * 2 * Math.PI) / den;
          const x0 = cx + radius * Math.cos(a0);
          const y0 = cy + radius * Math.sin(a0);
          const x1 = cx + radius * Math.cos(a1);
          const y1 = cy + radius * Math.sin(a1);
          const largeArc = a1 - a0 > Math.PI ? 1 : 0;
          const d = `M ${cx.toFixed(2)} ${cy.toFixed(2)} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
          parts.push(
            `<path d="${d}" fill="${isFilled ? fillColor : emptyColor}" stroke="${style.inkColor}" stroke-width="1.4" stroke-linejoin="round"/>`
          );
        }
        parts.push(
          `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="none" stroke="${style.inkColor}" stroke-width="2"/>`
        );
      }
    } else {
      const { cols, rows } = resolveRectGrid(den, rectLayout, shape);
      const cellW = unitW / cols;
      const cellH = unitH / rows;
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = 0; cc < cols; cc++) {
          const k = rr * cols + cc;
          const partIdx = u * den + k;
          const isFilled = partIdx < num;
          const rx = ux + cc * cellW;
          const ry = uy + rr * cellH;
          parts.push(
            `<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${cellW.toFixed(2)}" height="${cellH.toFixed(2)}" fill="${isFilled ? fillColor : emptyColor}" stroke="${style.inkColor}" stroke-width="1.2"/>`
          );
        }
      }
      parts.push(
        `<rect x="${ux.toFixed(2)}" y="${uy.toFixed(2)}" width="${unitW.toFixed(2)}" height="${unitH.toFixed(2)}" fill="none" stroke="${style.inkColor}" stroke-width="2" rx="2"/>`
      );
    }

    if (totalUnits > 1) {
      const shadedInUnit = Math.max(0, Math.min(den, num - u * den));
      const unitLbl = shadedInUnit === den ? `${den}/${den} = 1` : `${shadedInUnit}/${den}`;
      parts.push(
        `<text x="${(ux + unitW / 2).toFixed(1)}" y="${(uy + unitH + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, style.mutedColor)}">${escXml(unitLbl)}</text>`
      );
    }
  }

  // Left-side mathematical fraction expression & mixed equivalent
  const exprCy = boxY + boxH / 2;
  const wholePart = Math.floor(num / den);
  const remPart = num % den;
  const hasMixed = showMixed && num > den;

  if (hasMixed) {
    const f1x = boxX + 26;
    renderStackedFraction(parts, f1x, exprCy - 4, String(num), String(den), style.fs(16), resolveTextColor(style, style.inkColor));
    parts.push(
      `<text x="${(f1x + 26).toFixed(1)}" y="${(exprCy + 2).toFixed(1)}" text-anchor="middle" font-size="${style.fs(15)}" font-weight="bold" fill="${resolveTextColor(style, style.mutedColor)}">=</text>`
    );
    if (remPart === 0) {
      parts.push(
        `<text x="${(f1x + 56).toFixed(1)}" y="${(exprCy + 3).toFixed(1)}" text-anchor="middle" font-size="${style.fs(18)}" font-weight="bold" fill="${resolveTextColor(style, fillColor)}">${wholePart}</text>`
      );
    } else {
      parts.push(
        `<text x="${(f1x + 52).toFixed(1)}" y="${(exprCy + 3).toFixed(1)}" text-anchor="middle" font-size="${style.fs(17)}" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">${wholePart}</text>`
      );
      parts.push(
        `<text x="${(f1x + 70).toFixed(1)}" y="${(exprCy + 2).toFixed(1)}" text-anchor="middle" font-size="${style.fs(14)}" fill="${resolveTextColor(style, style.mutedColor)}">+</text>`
      );
      renderStackedFraction(
        parts,
        f1x + 92,
        exprCy - 4,
        String(remPart),
        String(den),
        style.fs(15),
        resolveTextColor(style, fillColor)
      );
    }
  } else {
    renderStackedFraction(
      parts,
      boxX + exprColW / 2,
      exprCy - 4,
      String(num),
      String(den),
      style.fs(18),
      resolveTextColor(style, style.inkColor)
    );
  }

  if (showKindBadge) {
    const kindText = classifyFractionPt(num, den);
    parts.push(
      `<text x="${(boxX + exprColW / 2).toFixed(1)}" y="${(exprCy + style.fs(32)).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10.5)}" font-weight="600" fill="${resolveTextColor(style, style.mutedColor)}">${escXml(kindText)}</text>`
    );
  }
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export interface FractionOperationResult {
  op: 'add' | 'subtract' | 'multiply';
  commonDen: number;
  alignedNum1: number;
  alignedNum2: number;
  rawNum: number;
  rawDen: number;
  simpNum: number;
  simpDen: number;
  isNegative: boolean;
}

export function computeFractionOperation(
  n1: number,
  d1: number,
  n2: number,
  d2: number,
  op: 'add' | 'subtract' | 'multiply'
): FractionOperationResult {
  const safeD1 = Math.max(1, Math.round(d1));
  const safeD2 = Math.max(1, Math.round(d2));
  const safeN1 = Math.max(0, Math.round(n1));
  const safeN2 = Math.max(0, Math.round(n2));

  if (op === 'multiply') {
    const rawNum = safeN1 * safeN2;
    const rawDen = safeD1 * safeD2;
    const g = gcdInt(rawNum, rawDen);
    return {
      op,
      commonDen: rawDen,
      alignedNum1: safeN1,
      alignedNum2: safeN2,
      rawNum,
      rawDen,
      simpNum: rawNum / g,
      simpDen: rawDen / g,
      isNegative: false,
    };
  }

  const commonDen = (safeD1 * safeD2) / gcdInt(safeD1, safeD2);
  const alignedNum1 = safeN1 * (commonDen / safeD1);
  const alignedNum2 = safeN2 * (commonDen / safeD2);
  const diff = alignedNum1 - alignedNum2;
  const rawNum = op === 'add' ? alignedNum1 + alignedNum2 : diff;
  const absNum = Math.abs(rawNum);
  const g = gcdInt(absNum, commonDen);
  return {
    op,
    commonDen,
    alignedNum1,
    alignedNum2,
    rawNum,
    rawDen: commonDen,
    simpNum: (rawNum < 0 ? -1 : 1) * (absNum / g),
    simpDen: commonDen / g,
    isNegative: rawNum < 0,
  };
}

function renderMiniFractionShape(
  parts: string[],
  opts: {
    cx: number;
    cy: number;
    w: number;
    h: number;
    num: number;
    den: number;
    shape: FractionShapeKind;
    rectLayout: FractionRectLayout;
    fillColor: string;
    emptyColor: string;
    inkColor: string;
    secondPartCount?: number;
    secondColor?: string;
    hatchMaskId?: string;
    remainingColor?: string;
  }
): void {
  const {
    cx,
    cy,
    w,
    h,
    num,
    den,
    shape,
    rectLayout,
    fillColor,
    emptyColor,
    inkColor,
    secondPartCount = 0,
    secondColor,
    hatchMaskId,
    remainingColor,
  } = opts;
  const ux = cx - w / 2;
  const uy = cy - h / 2;

  const sliceStrokeW = den > 20 ? '0.65' : '1.15';

  if (shape === 'circle') {
    const radius = Math.min(w, h) / 2;
    if (den <= 1) {
      const isCrossed = !!hatchMaskId && num > 0 && secondPartCount > 0;
      const col = num > 0 ? (hatchMaskId && !isCrossed ? remainingColor || fillColor : fillColor) : emptyColor;
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="${col}" stroke="${inkColor}" stroke-width="1.8"/>`);
      if (isCrossed && hatchMaskId) {
        parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="url(#${hatchMaskId})" stroke="${inkColor}" stroke-width="1.8"/>`);
      }
      return;
    }
    for (let k = 0; k < den; k++) {
      let col = emptyColor;
      let isCrossed = false;
      if (secondPartCount > 0 && secondColor) {
        if (k < num) col = fillColor;
        else if (k < num + secondPartCount) col = secondColor;
      } else if (hatchMaskId && k < num) {
        isCrossed = k >= Math.max(0, num - secondPartCount);
        col = isCrossed ? fillColor : remainingColor || fillColor;
      } else if (k < num) {
        col = fillColor;
      }
      const a0 = -Math.PI / 2 + (k * 2 * Math.PI) / den;
      const a1 = -Math.PI / 2 + ((k + 1) * 2 * Math.PI) / den;
      const x0 = cx + radius * Math.cos(a0);
      const y0 = cy + radius * Math.sin(a0);
      const x1 = cx + radius * Math.cos(a1);
      const y1 = cy + radius * Math.sin(a1);
      const largeArc = a1 - a0 > Math.PI ? 1 : 0;
      const d = `M ${cx.toFixed(2)} ${cy.toFixed(2)} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
      parts.push(`<path d="${d}" fill="${col}" stroke="${inkColor}" stroke-width="${sliceStrokeW}" stroke-linejoin="round"/>`);
      if (isCrossed && hatchMaskId) {
        parts.push(`<path d="${d}" fill="url(#${hatchMaskId})" stroke="${inkColor}" stroke-width="${sliceStrokeW}"/>`);
      }
    }
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="none" stroke="${inkColor}" stroke-width="1.8"/>`);
    return;
  }

  const { cols, rows } = resolveRectGrid(den, rectLayout, shape);
  const cellW = w / cols;
  const cellH = h / rows;
  for (let rr = 0; rr < rows; rr++) {
    for (let cc = 0; cc < cols; cc++) {
      const k = rr * cols + cc;
      let col = emptyColor;
      let isCrossed = false;
      if (secondPartCount > 0 && secondColor) {
        if (k < num) col = fillColor;
        else if (k < num + secondPartCount) col = secondColor;
      } else if (hatchMaskId && k < num) {
        isCrossed = k >= Math.max(0, num - secondPartCount);
        col = isCrossed ? fillColor : remainingColor || fillColor;
      } else if (k < num) {
        col = fillColor;
      }
      const rx = ux + cc * cellW;
      const ry = uy + rr * cellH;
      parts.push(`<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${cellW.toFixed(2)}" height="${cellH.toFixed(2)}" fill="${col}" stroke="${inkColor}" stroke-width="${sliceStrokeW}"/>`);
      if (isCrossed && hatchMaskId) {
        parts.push(`<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${cellW.toFixed(2)}" height="${cellH.toFixed(2)}" fill="url(#${hatchMaskId})"/>`);
      }
    }
  }
  parts.push(`<rect x="${ux.toFixed(2)}" y="${uy.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="none" stroke="${inkColor}" stroke-width="1.8" rx="2"/>`);
}

export function renderFractionDiagramSvg(
  spec: ChartBuilderSpec,
  style: DiagramVisualStyle
): { svg: string; errors: string[] } {
  const num1 = Math.max(0, Math.min(48, Math.round(spec.fractionNumerator ?? 7)));
  const den1 = Math.max(1, Math.min(36, Math.round(spec.fractionDenominator ?? 4)));
  const mode: FractionMode =
    spec.fractionMode || (spec.fractionCompareEnabled ? 'compare' : 'single');
  const num2 = Math.max(0, Math.min(48, Math.round(spec.fractionNumerator2 ?? 3)));
  const den2 = Math.max(1, Math.min(36, Math.round(spec.fractionDenominator2 ?? 4)));

  const shape: FractionShapeKind = spec.fractionShape || 'circle';
  const rectLayout: FractionRectLayout =
    spec.fractionRectLayout || (shape === 'rectangle' ? 'vertical' : 'grid');
  const showMixed = spec.fractionShowMixed !== false;
  const showKindBadge = spec.fractionShowKindBadge !== false;

  const fill1 = style.isGray
    ? style.palette[1]
    : spec.fractionFillColor || style.palette[0];
  const fill2 = style.isGray
    ? style.palette[2]
    : spec.fractionFillColor2 || style.palette[1];
  const resCol = style.isGray
    ? style.inkColor
    : spec.fractionResultColor || style.palette[2] || '#0F766E';
  const emptyCol =
    spec.fractionEmptyColor || (style.darkCanvas ? '#1E293B' : '#F1F5F9');

  const W = Math.max(440, spec.widthPx || 640);
  const isOp = mode === 'add' || mode === 'subtract' || mode === 'multiply';
  const isCompare = mode === 'compare';
  const H = Math.max(260, spec.heightPx || (isCompare || isOp ? 380 : 300));
  const padX = 24;
  const padT = spec.title ? 44 : 20;
  const padB = isCompare || isOp ? 34 : 20;
  const uid = (spec.figureId || 'fr').replace(/[^a-zA-Z0-9_-]/g, '').slice(-8) || 'fr';
  const subHatchId = `frSub-${uid}`;

  const availH = H - padT - padB;
  const availW = W - padX * 2;
  const zoomCtx = buildDelimitedZoomContext(
    spec,
    { x: 6, y: padT - 4, w: W - 12, h: H - (padT - 4) - padB + 4 },
    `fr-${uid}`
  );

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`,
    `<defs><pattern id="${subHatchId}" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="8" stroke="${style.inkColor}" stroke-opacity="0.72" stroke-width="2"/></pattern></defs>`,
    zoomCtx.clipDef,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`,
    renderTitle(spec, W, padX, style),
  ];

  const footerParts: string[] = [];
  if (zoomCtx.active) parts.push(zoomCtx.openGroup);

  if (isOp) {
    const opRes = computeFractionOperation(num1, den1, num2, den2, mode);
    const opSym = mode === 'add' ? '+' : mode === 'subtract' ? '−' : '×';
    const topY = padT + availH * 0.23;
    const sepY = padT + availH * 0.46;
    const botY = padT + availH * 0.72;
    const isRect = shape === 'rectangle';
    const ratio = isRect ? 1.85 : 1;

    // ------------------------------------------------------------------
    // Top row: Exact multi-unit representation for Operand 1 [op] Operand 2
    // Both operands share the exact same physical unit dimensions (topUnitW x topUnitH)
    // ------------------------------------------------------------------
    const rawUnits1 = Math.max(1, num1 === 0 ? 1 : Math.ceil(num1 / den1));
    const rawUnits2 = Math.max(1, num2 === 0 ? 1 : Math.ceil(num2 / den2));
    const visUnits1 = Math.min(8, rawUnits1);
    const visUnits2 = Math.min(8, rawUnits2);
    const totalTopShapes = visUnits1 + visUnits2;

    const eqTopFs = style.fs(15.5);
    const wExpr1 = measureStackedFractionWidth(String(num1), String(den1), eqTopFs);
    const wExpr2 = measureStackedFractionWidth(String(num2), String(den2), eqTopFs);
    const exprGap = 12;
    const opSpace = 44;
    const unitGap = totalTopShapes > 5 ? 6 : 9;
    const topShapeGaps = (Math.max(0, visUnits1 - 1) + Math.max(0, visUnits2 - 1)) * unitGap;
    const shapesBudgetW = Math.max(120, availW - wExpr1 - wExpr2 - exprGap * 2 - opSpace - topShapeGaps);
    const topMaxH = Math.max(36, availH * 0.36);
    let topUnitW = Math.min(isRect ? 108 : 74, shapesBudgetW / totalTopShapes, topMaxH * ratio);
    topUnitW = Math.max(20, topUnitW);
    const topUnitH = topUnitW / ratio;

    const block1W = wExpr1 + exprGap + visUnits1 * topUnitW + Math.max(0, visUnits1 - 1) * unitGap;
    const block2W = wExpr2 + exprGap + visUnits2 * topUnitW + Math.max(0, visUnits2 - 1) * unitGap;
    const fullTopW = block1W + opSpace + block2W;
    const topStartX = padX + Math.max(0, (availW - fullTopW) / 2);

    // Operand 1
    renderStackedFraction(
      parts,
      topStartX + wExpr1 / 2,
      topY - 4,
      String(num1),
      String(den1),
      eqTopFs,
      resolveTextColor(style, fill1)
    );
    const op1ShapesX = topStartX + wExpr1 + exprGap;
    for (let u = 0; u < visUnits1; u++) {
      const shadedInUnit = Math.max(0, Math.min(den1, num1 - u * den1));
      renderMiniFractionShape(parts, {
        cx: op1ShapesX + u * (topUnitW + unitGap) + topUnitW / 2,
        cy: topY,
        w: topUnitW,
        h: topUnitH,
        num: shadedInUnit,
        den: den1,
        shape,
        rectLayout,
        fillColor: fill1,
        emptyColor: emptyCol,
        inkColor: style.inkColor,
      });
    }
    if (rawUnits1 > visUnits1) {
      parts.push(
        `<text x="${(op1ShapesX + (visUnits1 * topUnitW + (visUnits1 - 1) * unitGap) / 2).toFixed(1)}" y="${(topY + topUnitH / 2 + 12).toFixed(1)}" text-anchor="middle" font-size="${style.fs(9)}" fill="${resolveTextColor(style, style.mutedColor)}">(${num1}/${den1} = ${rawUnits1} un.)</text>`
      );
    }

    // Operator symbol
    parts.push(
      `<text x="${(topStartX + block1W + opSpace / 2).toFixed(1)}" y="${(topY + 5).toFixed(1)}" text-anchor="middle" font-size="${style.fs(22)}" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">${opSym}</text>`
    );

    // Operand 2
    const op2StartX = topStartX + block1W + opSpace;
    renderStackedFraction(
      parts,
      op2StartX + wExpr2 / 2,
      topY - 4,
      String(num2),
      String(den2),
      eqTopFs,
      resolveTextColor(style, fill2)
    );
    const op2ShapesX = op2StartX + wExpr2 + exprGap;
    for (let u = 0; u < visUnits2; u++) {
      const shadedInUnit = Math.max(0, Math.min(den2, num2 - u * den2));
      renderMiniFractionShape(parts, {
        cx: op2ShapesX + u * (topUnitW + unitGap) + topUnitW / 2,
        cy: topY,
        w: topUnitW,
        h: topUnitH,
        num: shadedInUnit,
        den: den2,
        shape,
        rectLayout,
        fillColor: fill2,
        emptyColor: emptyCol,
        inkColor: style.inkColor,
      });
    }
    if (rawUnits2 > visUnits2) {
      parts.push(
        `<text x="${(op2ShapesX + (visUnits2 * topUnitW + (visUnits2 - 1) * unitGap) / 2).toFixed(1)}" y="${(topY + topUnitH / 2 + 12).toFixed(1)}" text-anchor="middle" font-size="${style.fs(9)}" fill="${resolveTextColor(style, style.mutedColor)}">(${num2}/${den2} = ${rawUnits2} un.)</text>`
      );
    }

    parts.push(`<line x1="${padX}" y1="${sepY.toFixed(1)}" x2="${W - padX}" y2="${sepY.toFixed(1)}" stroke="${style.frameStroke}" stroke-dasharray="4 3" stroke-width="1"/>`);

    // ------------------------------------------------------------------
    // Bottom-left: Dynamic collision-free mathematical equation
    // ------------------------------------------------------------------
    const eqBotFs = style.fs(15);
    const eqResFs = style.fs(16);
    const opSignGap = 20;
    let curX = padX + 8;

    const w1 = measureStackedFractionWidth(String(num1), String(den1), eqBotFs);
    renderStackedFraction(parts, curX + w1 / 2, botY - 4, String(num1), String(den1), eqBotFs, resolveTextColor(style, fill1));
    curX += w1 + opSignGap / 2;

    parts.push(`<text x="${curX.toFixed(1)}" y="${(botY + 2).toFixed(1)}" text-anchor="middle" font-size="${eqBotFs}" font-weight="bold" fill="${resolveTextColor(style, style.mutedColor)}">${opSym}</text>`);
    curX += opSignGap / 2;

    const w2 = measureStackedFractionWidth(String(num2), String(den2), eqBotFs);
    renderStackedFraction(parts, curX + w2 / 2, botY - 4, String(num2), String(den2), eqBotFs, resolveTextColor(style, fill2));
    curX += w2 + opSignGap / 2;

    parts.push(`<text x="${curX.toFixed(1)}" y="${(botY + 2).toFixed(1)}" text-anchor="middle" font-size="${eqBotFs}" font-weight="bold" fill="${resolveTextColor(style, style.mutedColor)}">=</text>`);
    curX += opSignGap / 2;

    const wRaw = measureStackedFractionWidth(String(opRes.rawNum), String(opRes.rawDen), eqResFs);
    renderStackedFraction(parts, curX + wRaw / 2, botY - 4, String(opRes.rawNum), String(opRes.rawDen), eqResFs, resolveTextColor(style, resCol));
    curX += wRaw;

    if (opRes.simpDen !== opRes.rawDen || opRes.simpNum !== opRes.rawNum) {
      curX += opSignGap / 2;
      parts.push(`<text x="${curX.toFixed(1)}" y="${(botY + 2).toFixed(1)}" text-anchor="middle" font-size="${eqBotFs}" font-weight="bold" fill="${resolveTextColor(style, style.mutedColor)}">=</text>`);
      curX += opSignGap / 2;
      if (opRes.simpDen === 1) {
        const intLabel = opRes.simpNum < 0 ? `−${Math.abs(opRes.simpNum)}` : String(opRes.simpNum);
        const wInt = Math.max(18, intLabel.length * style.fs(11));
        parts.push(`<text x="${(curX + wInt / 2).toFixed(1)}" y="${(botY + 4).toFixed(1)}" text-anchor="middle" font-size="${style.fs(18)}" font-weight="bold" fill="${resolveTextColor(style, resCol)}">${escXml(intLabel)}</text>`);
        curX += wInt;
      } else {
        const wSimp = measureStackedFractionWidth(String(opRes.simpNum), String(opRes.simpDen), eqResFs);
        renderStackedFraction(parts, curX + wSimp / 2, botY - 4, String(opRes.simpNum), String(opRes.simpDen), eqResFs, resolveTextColor(style, resCol));
        curX += wSimp;
      }
    }

    // ------------------------------------------------------------------
    // Bottom-right: Exact result visual strictly inside [resStartX, W - padX]
    // ------------------------------------------------------------------
    const resStartX = Math.max(curX + 16, W * 0.43);
    const resZoneW = Math.max(140, W - padX - resStartX);
    const resCenterX = resStartX + resZoneW / 2;
    const botMaxH = Math.max(54, availH * 0.38);

    const renderUnitSetInResultZone = (
      unitsCount: number,
      drawUnitFn: (u: number, cx: number, cy: number, uW: number, uH: number) => void
    ): { bottomY: number } => {
      const clampedUnits = Math.max(1, Math.min(10, unitsCount));
      const rowsCount = clampedUnits > 5 ? 2 : 1;
      const colsPerRow = Math.ceil(clampedUnits / rowsCount);
      const uGapX = clampedUnits > 4 ? 7 : 10;
      const uGapY = 8;
      const maxHPerRow = (botMaxH - (rowsCount - 1) * uGapY) / rowsCount;
      const maxWPerCol = (resZoneW - (colsPerRow - 1) * uGapX) / colsPerRow;
      let uW = Math.min(isRect ? 130 : 86, maxWPerCol, maxHPerRow * ratio);
      uW = Math.max(22, uW);
      const uH = uW / ratio;
      const totalGridH = rowsCount * uH + (rowsCount - 1) * uGapY;
      const startY = botY - totalGridH / 2 - 4;

      for (let u = 0; u < clampedUnits; u++) {
        const r = Math.floor(u / colsPerRow);
        const c = u % colsPerRow;
        const itemsInRow = r === rowsCount - 1 ? clampedUnits - r * colsPerRow : colsPerRow;
        const rowSpanW = itemsInRow * uW + (itemsInRow - 1) * uGapX;
        const ucx = resCenterX - rowSpanW / 2 + c * (uW + uGapX) + uW / 2;
        const ucy = startY + r * (uH + uGapY) + uH / 2;
        drawUnitFn(u, ucx, ucy, uW, uH);
      }
      return { bottomY: startY + totalGridH };
    };

    const simpLabel =
      opRes.simpDen === 1
        ? opRes.simpNum < 0
          ? `-${Math.abs(opRes.simpNum)}`
          : String(opRes.simpNum)
        : opRes.simpNum < 0
        ? `-${Math.abs(opRes.simpNum)}/${opRes.simpDen}`
        : `${opRes.simpNum}/${opRes.simpDen}`;

    if (mode === 'multiply') {
      const unitsX = Math.max(1, Math.ceil(num1 / den1));
      const unitsY = Math.max(1, Math.ceil(num2 / den2));
      const totalCols = unitsX * den1;
      const totalRows = unitsY * den2;

      if (totalCols <= 28 && totalRows <= 24) {
        const aspect = (unitsX * (isRect ? 1.55 : 1)) / unitsY;
        let gridH = Math.min(botMaxH - 4, resZoneW / Math.max(0.45, aspect));
        let gridW = gridH * aspect;
        if (gridW > resZoneW - 8) {
          gridW = resZoneW - 8;
          gridH = gridW / Math.max(0.45, aspect);
        }
        gridW = Math.max(70, gridW);
        gridH = Math.max(48, gridH);

        const gx = resCenterX - gridW / 2;
        const gy = botY - gridH / 2 - 4;
        const cw = gridW / totalCols;
        const ch = gridH / totalRows;

        for (let rr = 0; rr < totalRows; rr++) {
          for (let cc = 0; cc < totalCols; cc++) {
            const inA = cc < num1;
            const inB = rr < num2;
            const cellFill = inA && inB ? resCol : inA ? fill1 : inB ? fill2 : emptyCol;
            const opq = inA && inB ? '0.94' : inA || inB ? '0.26' : '1';
            parts.push(
              `<rect x="${(gx + cc * cw).toFixed(2)}" y="${(gy + rr * ch).toFixed(2)}" width="${cw.toFixed(2)}" height="${ch.toFixed(2)}" fill="${cellFill}" fill-opacity="${opq}" stroke="${style.inkColor}" stroke-width="0.75"/>`
            );
          }
        }
        // Bold whole-unit borders around each 1x1 unit (den1 cols x den2 rows)
        for (let uxIdx = 1; uxIdx < unitsX; uxIdx++) {
          const lx = gx + uxIdx * den1 * cw;
          parts.push(`<line x1="${lx.toFixed(2)}" y1="${gy.toFixed(2)}" x2="${lx.toFixed(2)}" y2="${(gy + gridH).toFixed(2)}" stroke="${style.inkColor}" stroke-width="2.1"/>`);
        }
        for (let uyIdx = 1; uyIdx < unitsY; uyIdx++) {
          const ly = gy + uyIdx * den2 * ch;
          parts.push(`<line x1="${gx.toFixed(2)}" y1="${ly.toFixed(2)}" x2="${(gx + gridW).toFixed(2)}" y2="${ly.toFixed(2)}" stroke="${style.inkColor}" stroke-width="2.1"/>`);
        }
        parts.push(`<rect x="${gx.toFixed(2)}" y="${gy.toFixed(2)}" width="${gridW.toFixed(2)}" height="${gridH.toFixed(2)}" fill="none" stroke="${style.inkColor}" stroke-width="2" rx="2"/>`);
        parts.push(
          `<text x="${resCenterX.toFixed(1)}" y="${(gy + gridH + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, resCol)}">Área sobreposta: ${num1}×${num2} de ${den1}×${den2} por unidade (= ${simpLabel})</text>`
        );
      } else {
        const useDen = Math.max(1, Math.min(60, opRes.simpDen));
        const useNum =
          opRes.simpDen <= 60 ? opRes.simpNum : Math.round((opRes.rawNum / opRes.rawDen) * useDen);
        const unitsNeeded = Math.max(1, useNum === 0 ? 1 : Math.ceil(useNum / useDen));
        const { bottomY } = renderUnitSetInResultZone(unitsNeeded, (u, ucx, ucy, uW, uH) => {
          const take = Math.max(0, Math.min(useDen, useNum - u * useDen));
          renderMiniFractionShape(parts, {
            cx: ucx,
            cy: ucy,
            w: uW,
            h: uH,
            num: take,
            den: useDen,
            shape,
            rectLayout,
            fillColor: resCol,
            emptyColor: emptyCol,
            inkColor: style.inkColor,
          });
        });
        parts.push(
          `<text x="${resCenterX.toFixed(1)}" y="${(bottomY + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, resCol)}">Resultado: ${simpLabel}</text>`
        );
      }
    } else if (mode === 'add') {
      if (opRes.commonDen <= 60) {
        const cDen = opRes.commonDen;
        const totalParts = opRes.alignedNum1 + opRes.alignedNum2;
        const unitsNeeded = Math.max(1, totalParts === 0 ? 1 : Math.ceil(totalParts / cDen));
        let rem1 = opRes.alignedNum1;
        let rem2 = opRes.alignedNum2;
        const { bottomY } = renderUnitSetInResultZone(unitsNeeded, (_u, ucx, ucy, uW, uH) => {
          const take1 = Math.min(cDen, rem1);
          rem1 -= take1;
          const capLeft = cDen - take1;
          const take2 = Math.min(capLeft, rem2);
          rem2 -= take2;
          renderMiniFractionShape(parts, {
            cx: ucx,
            cy: ucy,
            w: uW,
            h: uH,
            num: take1,
            den: cDen,
            shape,
            rectLayout,
            fillColor: fill1,
            emptyColor: emptyCol,
            inkColor: style.inkColor,
            secondPartCount: take2,
            secondColor: fill2,
          });
        });
        parts.push(
          `<text x="${resCenterX.toFixed(1)}" y="${(bottomY + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, resCol)}">Resultado unido: ${escXml(simpLabel)}</text>`
        );
      } else {
        const useDen = opRes.simpDen <= 60 ? opRes.simpDen : 48;
        const useNum =
          opRes.simpDen <= 60
            ? opRes.simpNum
            : Math.round((opRes.rawNum / opRes.rawDen) * useDen);
        const unitsNeeded = Math.max(1, useNum === 0 ? 1 : Math.ceil(useNum / useDen));
        const { bottomY } = renderUnitSetInResultZone(unitsNeeded, (u, ucx, ucy, uW, uH) => {
          const take = Math.max(0, Math.min(useDen, useNum - u * useDen));
          renderMiniFractionShape(parts, {
            cx: ucx,
            cy: ucy,
            w: uW,
            h: uH,
            num: take,
            den: useDen,
            shape,
            rectLayout,
            fillColor: resCol,
            emptyColor: emptyCol,
            inkColor: style.inkColor,
          });
        });
        parts.push(
          `<text x="${resCenterX.toFixed(1)}" y="${(bottomY + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, resCol)}">Resultado unido: ${escXml(simpLabel)}</text>`
        );
      }
    } else {
      // Subtraction: when positive/zero, cross out from the LAST unit backward so whole units stay intact on the left!
      // When negative, show canceled slices + remaining deficit in resCol.
      if (!opRes.isNegative) {
        if (opRes.commonDen <= 60) {
          const cDen = opRes.commonDen;
          const totalA = opRes.alignedNum1;
          const unitsNeeded = Math.max(1, totalA === 0 ? 1 : Math.ceil(totalA / cDen));
          const takePerUnit: number[] = [];
          let remA = totalA;
          for (let u = 0; u < unitsNeeded; u++) {
            const t = Math.min(cDen, remA);
            takePerUnit.push(t);
            remA -= t;
          }
          const crossPerUnit = new Array<number>(unitsNeeded).fill(0);
          let remSub = Math.min(totalA, opRes.alignedNum2);
          for (let u = unitsNeeded - 1; u >= 0; u--) {
            const crossHere = Math.min(takePerUnit[u], remSub);
            crossPerUnit[u] = crossHere;
            remSub -= crossHere;
          }

          const { bottomY } = renderUnitSetInResultZone(unitsNeeded, (u, ucx, ucy, uW, uH) => {
            renderMiniFractionShape(parts, {
              cx: ucx,
              cy: ucy,
              w: uW,
              h: uH,
              num: takePerUnit[u],
              den: cDen,
              shape,
              rectLayout,
              fillColor: fill1,
              emptyColor: emptyCol,
              inkColor: style.inkColor,
              secondPartCount: crossPerUnit[u],
              hatchMaskId: subHatchId,
              remainingColor: resCol,
            });
          });
          parts.push(
            `<text x="${resCenterX.toFixed(1)}" y="${(bottomY + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, resCol)}">Restante (resultado): ${escXml(simpLabel)}</text>`
          );
        } else {
          const useDen = opRes.simpDen <= 60 ? opRes.simpDen : 48;
          const useNum =
            opRes.simpDen <= 60
              ? opRes.simpNum
              : Math.round((opRes.rawNum / opRes.rawDen) * useDen);
          const unitsNeeded = Math.max(1, useNum === 0 ? 1 : Math.ceil(useNum / useDen));
          const { bottomY } = renderUnitSetInResultZone(unitsNeeded, (u, ucx, ucy, uW, uH) => {
            const take = Math.max(0, Math.min(useDen, useNum - u * useDen));
            renderMiniFractionShape(parts, {
              cx: ucx,
              cy: ucy,
              w: uW,
              h: uH,
              num: take,
              den: useDen,
              shape,
              rectLayout,
              fillColor: resCol,
              emptyColor: emptyCol,
              inkColor: style.inkColor,
            });
          });
          parts.push(
            `<text x="${resCenterX.toFixed(1)}" y="${(bottomY + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, resCol)}">Restante (resultado): ${escXml(simpLabel)}</text>`
          );
        }
      } else {
        // Negative result (a/b < c/d): show the subtrahend total with canceled portion + deficit portion in resCol
        const cDen = opRes.commonDen <= 60 ? opRes.commonDen : opRes.simpDen <= 60 ? opRes.simpDen : 48;
        const canceledCount =
          opRes.commonDen <= 60 ? opRes.alignedNum1 : 0;
        const deficitCount =
          opRes.commonDen <= 60
            ? Math.abs(opRes.rawNum)
            : opRes.simpDen <= 60
            ? Math.abs(opRes.simpNum)
            : Math.round((Math.abs(opRes.rawNum) / opRes.rawDen) * cDen);
        const totalShow = canceledCount + deficitCount;
        const unitsNeeded = Math.max(1, Math.ceil(totalShow / cDen));
        let remCancel = canceledCount;
        let remDef = deficitCount;
        const { bottomY } = renderUnitSetInResultZone(unitsNeeded, (_u, ucx, ucy, uW, uH) => {
          const takeC = Math.min(cDen, remCancel);
          remCancel -= takeC;
          const cap = cDen - takeC;
          const takeD = Math.min(cap, remDef);
          remDef -= takeD;
          renderMiniFractionShape(parts, {
            cx: ucx,
            cy: ucy,
            w: uW,
            h: uH,
            num: takeC,
            den: cDen,
            shape,
            rectLayout,
            fillColor: fill1,
            emptyColor: emptyCol,
            inkColor: style.inkColor,
            secondPartCount: takeD,
            secondColor: resCol,
          });
        });
        parts.push(
          `<text x="${resCenterX.toFixed(1)}" y="${(bottomY + 14).toFixed(1)}" text-anchor="middle" font-size="${style.fs(10)}" font-weight="600" fill="${resolveTextColor(style, resCol)}">Diferença negativa (défice): ${escXml(simpLabel)}</text>`
        );
      }
    }

    const resSummary = `${num1}/${den1} ${opSym} ${num2}/${den2} = ${simpLabel}`;
    footerParts.push(
      `<text x="${W / 2}" y="${H - 10}" text-anchor="middle" font-size="${style.fs(12.5)}" font-weight="bold" fill="${resolveTextColor(style, resCol)}">Operação: ${escXml(resSummary)}</text>`
    );
  } else if (isCompare) {
    const rowH = (availH - 18) / 2;
    const cmpUnits1 = Math.max(1, Math.min(12, num1 === 0 ? 1 : Math.ceil(num1 / den1)));
    const cmpUnits2 = Math.max(1, Math.min(12, num2 === 0 ? 1 : Math.ceil(num2 / den2)));
    const maxCmpUnits = Math.max(cmpUnits1, cmpUnits2);
    const sharedExprColW = showMixed && (num1 > den1 || num2 > den2) ? 142 : 92;
    renderFractionRow(parts, {
      num: num1,
      den: den1,
      shape,
      rectLayout,
      fillColor: fill1,
      emptyColor: emptyCol,
      showMixed,
      showKindBadge,
      boxX: padX,
      boxY: padT,
      boxW: availW,
      boxH: rowH,
      style,
      syncUnitsCount: maxCmpUnits,
      syncExprColW: sharedExprColW,
    });
    parts.push(
      `<line x1="${padX}" y1="${(padT + rowH + 9).toFixed(1)}" x2="${W - padX}" y2="${(padT + rowH + 9).toFixed(1)}" stroke="${style.frameStroke}" stroke-dasharray="4 3" stroke-width="1"/>`
    );
    renderFractionRow(parts, {
      num: num2,
      den: den2,
      shape,
      rectLayout,
      fillColor: fill2,
      emptyColor: emptyCol,
      showMixed,
      showKindBadge,
      boxX: padX,
      boxY: padT + rowH + 18,
      boxW: availW,
      boxH: rowH,
      style,
      syncUnitsCount: maxCmpUnits,
      syncExprColW: sharedExprColW,
    });

    const v1 = num1 / den1;
    const v2 = num2 / den2;
    const cmpSym = Math.abs(v1 - v2) < 1e-9 ? '=' : v1 < v2 ? '<' : '>';
    const cmpLabel = `${num1}/${den1} ${cmpSym} ${num2}/${den2}`;
    footerParts.push(
      `<text x="${W / 2}" y="${H - 10}" text-anchor="middle" font-size="${style.fs(12.5)}" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">Comparação: ${escXml(cmpLabel)}</text>`
    );
  } else {
    renderFractionRow(parts, {
      num: num1,
      den: den1,
      shape,
      rectLayout,
      fillColor: fill1,
      emptyColor: emptyCol,
      showMixed,
      showKindBadge,
      boxX: padX,
      boxY: padT,
      boxW: availW,
      boxH: availH,
      style,
    });
  }

  const customTextSvg = renderCustomDrawingTextsSvg(
    spec,
    { x: padX, y: padT, w: availW, h: availH },
    style,
    zoomCtx
  );
  if (customTextSvg) parts.push(customTextSvg);

  if (zoomCtx.active) {
    parts.push(zoomCtx.closeGroup);
    parts.push(zoomCtx.frameRect(style.frameStroke));
  }
  parts.push(...footerParts);
  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

// ============================================================================
// 3. SETS & SET OPERATIONS (PORTUGUESE TEXTBOOK VENN DIAGRAMS)
// ============================================================================

export function parseSetElements(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((item) => {
      if (!seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    });
  return out;
}

export interface SetRegionAnalysis {
  regions: Record<SetRegionKey, string[]>;
  activeRegions: SetRegionKey[];
  resultElements: string[];
  formulaText: string;
}

export function computeSetRegionsAndResult(spec: ChartBuilderSpec): SetRegionAnalysis {
  const count: 2 | 3 = spec.setsCount === 3 ? 3 : 2;
  const op: SetOperationKind = spec.setsOperation || 'intersection';
  const lblA = (spec.setsLabelA || 'A').trim() || 'A';
  const lblB = (spec.setsLabelB || 'B').trim() || 'B';
  const lblC = (spec.setsLabelC || 'C').trim() || 'C';
  const lblU = (spec.setsUniverseLabel || 'U').trim() || 'U';

  const arrA = parseSetElements(spec.setsElementsA);
  const arrB = parseSetElements(spec.setsElementsB);
  const arrC = count === 3 ? parseSetElements(spec.setsElementsC) : [];
  const arrU = parseSetElements(spec.setsElementsU);

  const setA = new Set(arrA);
  const setB = new Set(arrB);
  const setC = new Set(arrC);

  const regions: Record<SetRegionKey, string[]> = {
    A: [],
    B: [],
    C: [],
    AB: [],
    AC: [],
    BC: [],
    ABC: [],
    U: [],
  };

  const allItems = parseSetElements([...arrA, ...arrB, ...arrC, ...arrU].join(','));

  if (count === 2 && op === 'disjoint') {
    // Disjoint representation: A and B have no overlap visually
    arrA.forEach((el) => regions.A.push(el));
    arrB.forEach((el) => {
      if (!setA.has(el)) regions.B.push(el);
    });
    arrU.forEach((el) => {
      if (!setA.has(el) && !setB.has(el)) regions.U.push(el);
    });
  } else if (count === 2 && op === 'subset') {
    // Subset B ⊂ A representation
    arrB.forEach((el) => regions.B.push(el));
    arrA.forEach((el) => {
      if (!setB.has(el)) regions.A.push(el);
    });
    arrU.forEach((el) => {
      if (!setA.has(el) && !setB.has(el)) regions.U.push(el);
    });
  } else {
    allItems.forEach((el) => {
      const inA = setA.has(el);
      const inB = setB.has(el);
      const inC = count === 3 && setC.has(el);

      if (count === 2) {
        if (inA && inB) regions.AB.push(el);
        else if (inA) regions.A.push(el);
        else if (inB) regions.B.push(el);
        else regions.U.push(el);
      } else {
        if (inA && inB && inC) regions.ABC.push(el);
        else if (inA && inB) regions.AB.push(el);
        else if (inA && inC) regions.AC.push(el);
        else if (inB && inC) regions.BC.push(el);
        else if (inA) regions.A.push(el);
        else if (inB) regions.B.push(el);
        else if (inC) regions.C.push(el);
        else regions.U.push(el);
      }
    });
  }

  let activeRegions: SetRegionKey[] = [];
  let formulaSymbol = '';

  if (count === 2) {
    switch (op) {
      case 'none':
        activeRegions = [];
        formulaSymbol = `${lblA}, ${lblB} ⊂ ${lblU}`;
        break;
      case 'union':
        activeRegions = ['A', 'AB', 'B'];
        formulaSymbol = `${lblA} ∪ ${lblB}`;
        break;
      case 'intersection':
        activeRegions = ['AB'];
        formulaSymbol = `${lblA} ∩ ${lblB}`;
        break;
      case 'diff-ab':
        activeRegions = ['A'];
        formulaSymbol = `${lblA} \\ ${lblB}`;
        break;
      case 'diff-ba':
        activeRegions = ['B'];
        formulaSymbol = `${lblB} \\ ${lblA}`;
        break;
      case 'sym-diff':
        activeRegions = ['A', 'B'];
        formulaSymbol = `${lblA} △ ${lblB}`;
        break;
      case 'complement-a':
        activeRegions = ['B', 'U'];
        formulaSymbol = `${lblU} \\ ${lblA} (Complementar de ${lblA})`;
        break;
      case 'complement-union':
        activeRegions = ['U'];
        formulaSymbol = `Complementar de (${lblA} ∪ ${lblB})`;
        break;
      case 'complement-inter':
        activeRegions = ['A', 'B', 'U'];
        formulaSymbol = `Complementar de (${lblA} ∩ ${lblB})`;
        break;
      case 'disjoint':
        activeRegions = [];
        formulaSymbol = `${lblA} ∩ ${lblB} = ∅`;
        break;
      case 'subset':
        activeRegions = ['B'];
        formulaSymbol = `${lblB} ⊂ ${lblA}`;
        break;
      case 'custom': {
        const allowed = new Set<SetRegionKey>(['A', 'B', 'AB', 'U']);
        activeRegions = (spec.setsCustomRegions || ['AB']).filter((r) => allowed.has(r));
        formulaSymbol = `Região selecionada`;
        break;
      }
    }
  } else {
    switch (op) {
      case 'none':
        activeRegions = [];
        formulaSymbol = `${lblA}, ${lblB}, ${lblC} ⊂ ${lblU}`;
        break;
      case 'union':
        activeRegions = ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'];
        formulaSymbol = `${lblA} ∪ ${lblB} ∪ ${lblC}`;
        break;
      case 'intersection':
        activeRegions = ['ABC'];
        formulaSymbol = `${lblA} ∩ ${lblB} ∩ ${lblC}`;
        break;
      case 'diff-ab':
        activeRegions = ['A', 'AC'];
        formulaSymbol = `${lblA} \\ ${lblB}`;
        break;
      case 'diff-ba':
        activeRegions = ['B', 'BC'];
        formulaSymbol = `${lblB} \\ ${lblA}`;
        break;
      case 'sym-diff':
        activeRegions = ['A', 'B', 'C', 'ABC'];
        formulaSymbol = `${lblA} △ ${lblB} △ ${lblC}`;
        break;
      case 'complement-a':
        activeRegions = ['B', 'C', 'BC', 'U'];
        formulaSymbol = `${lblU} \\ ${lblA} (Complementar de ${lblA})`;
        break;
      case 'complement-union':
        activeRegions = ['U'];
        formulaSymbol = `Complementar de (${lblA} ∪ ${lblB} ∪ ${lblC})`;
        break;
      case 'complement-inter':
        activeRegions = ['A', 'B', 'C', 'AB', 'AC', 'BC', 'U'];
        formulaSymbol = `Complementar de (${lblA} ∩ ${lblB} ∩ ${lblC})`;
        break;
      case 'disjoint':
      case 'subset':
        activeRegions = ['ABC'];
        formulaSymbol = `${lblA} ∩ ${lblB} ∩ ${lblC}`;
        break;
      case 'custom':
        activeRegions = spec.setsCustomRegions || ['ABC'];
        formulaSymbol = `Região selecionada`;
        break;
    }
  }

  const resultElements = activeRegions.flatMap((r) => regions[r]);
  const mode = spec.setsContentMode || 'elements';

  let formulaText = formulaSymbol;
  if (op === 'disjoint' || op === 'subset' || op === 'none') {
    formulaText = formulaSymbol;
  } else if (mode === 'elements') {
    const formattedList =
      resultElements.length > 0 ? `{ ${resultElements.join(', ')} }` : '∅';
    formulaText = `${formulaSymbol} = ${formattedList}`;
  } else if (mode === 'cardinality') {
    formulaText = `#(${formulaSymbol}) = ${resultElements.length}`;
  }

  return { regions, activeRegions, resultElements, formulaText };
}

function drawRegionContent(
  parts: string[],
  items: string[],
  cx: number,
  cy: number,
  maxBoxW: number,
  mode: 'elements' | 'abstract' | 'cardinality',
  showDots: boolean,
  dotColor: string,
  style: DiagramVisualStyle,
  spacingScale = 1
): void {
  if (mode === 'abstract') return;
  if (mode === 'cardinality') {
    parts.push(
      `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" font-size="${style.fs(12.5)}" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">${items.length}</text>`
    );
    return;
  }
  if (items.length === 0) return;

  const shown = items.slice(0, 10);
  const cols = shown.length >= 4 && maxBoxW >= 78 ? 2 : 1;
  const rows = Math.ceil(shown.length / cols);
  const rowStep = style.fs(14.5) * Math.max(0.65, Math.min(2, spacingScale));
  const colStep = cols === 2 ? Math.min(62, maxBoxW * 0.48 * Math.max(0.75, Math.min(1.5, spacingScale))) : 0;
  const startY = cy - ((rows - 1) * rowStep) / 2 + 3;

  shown.forEach((el, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = cx + (cols === 2 ? (c === 0 ? -colStep * 0.55 : colStep * 0.55) : 0);
    const y = startY + r * rowStep;
    const text = el.length > 7 ? `${el.slice(0, 6)}…` : el;
    const txtFill = resolveTextColor(style, style.inkColor);
    if (showDots) {
      parts.push(
        `<circle cx="${(x - 10).toFixed(1)}" cy="${(y - 3.5).toFixed(1)}" r="2.2" fill="${dotColor}"/>`
      );
      parts.push(
        `<text x="${(x - 5).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="start" font-size="${style.fs(11)}" font-weight="600" fill="${txtFill}">${escXml(text)}</text>`
      );
    } else {
      parts.push(
        `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="${style.fs(11)}" font-weight="600" fill="${txtFill}">${escXml(text)}</text>`
      );
    }
  });
}

// ============================================================================
// 4. FUNCTIONS & RELATIONS IN VENN (ARROW) DIAGRAMS
// ============================================================================

export interface VennFunctionAnalysis {
  domain: string[];
  codomain: string[];
  validPairs: VennFunctionPair[];
  imageSet: string[];
  isFunction: boolean;
  isInjective: boolean;
  isSurjective: boolean;
  isBijective: boolean;
  classification: string;
}

export function analyzeVennFunctionRelation(
  rawDomain: string | undefined,
  rawCodomain: string | undefined,
  pairs: VennFunctionPair[]
): VennFunctionAnalysis {
  const domain = parseSetElements(rawDomain);
  const codomain = parseSetElements(rawCodomain);
  const domSet = new Set(domain);
  const codSet = new Set(codomain);

  const validPairs = (pairs || []).filter((p) => domSet.has(p.from) && codSet.has(p.to));
  const outMap = new Map<string, string[]>();
  const inMap = new Map<string, string[]>();
  domain.forEach((d) => outMap.set(d, []));
  codomain.forEach((c) => inMap.set(c, []));

  validPairs.forEach((p) => {
    const outs = outMap.get(p.from)!;
    if (!outs.includes(p.to)) outs.push(p.to);
    const ins = inMap.get(p.to)!;
    if (!ins.includes(p.from)) ins.push(p.from);
  });

  const isFunction =
    domain.length > 0 &&
    domain.every((d) => (outMap.get(d)?.length || 0) === 1);

  const imageSet = codomain.filter((c) => (inMap.get(c)?.length || 0) > 0);
  const isInjective =
    isFunction &&
    imageSet.every((c) => (inMap.get(c)?.length || 0) <= 1);
  const isSurjective =
    isFunction &&
    codomain.length > 0 &&
    codomain.every((c) => (inMap.get(c)?.length || 0) >= 1);
  const isBijective = isInjective && isSurjective;

  let classification = 'Relação entre conjuntos';
  if (!isFunction) {
    const missing = domain.filter((d) => (outMap.get(d)?.length || 0) === 0);
    const multi = domain.filter((d) => (outMap.get(d)?.length || 0) > 1);
    if (multi.length > 0) {
      classification = `Não é função (${multi[0]} tem ${outMap.get(multi[0])?.length} imagens)`;
    } else if (missing.length > 0) {
      classification = `Não é função (${missing[0]} não tem imagem)`;
    } else {
      classification = 'Não é função';
    }
  } else if (isBijective) {
    classification = 'Função Bijetiva (injetiva e sobrejetiva)';
  } else if (isInjective) {
    classification = 'Função Injetiva (não sobrejetiva)';
  } else if (isSurjective) {
    classification = 'Função Sobrejetiva (não injetiva)';
  } else if (imageSet.length === 1 && domain.length > 1) {
    classification = 'Função Constante (não injetiva)';
  } else {
    classification = 'Função (não injetiva nem sobrejetiva)';
  }

  return {
    domain,
    codomain,
    validPairs,
    imageSet,
    isFunction,
    isInjective,
    isSurjective,
    isBijective,
    classification,
  };
}

export function renderSetsFunctionArrowSvg(
  spec: ChartBuilderSpec,
  style: DiagramVisualStyle
): { svg: string; errors: string[] } {
  const lblA = (spec.setsLabelA || 'A').trim() || 'A';
  const lblB = (spec.setsLabelB || 'B').trim() || 'B';
  const fnName = (spec.setsFunctionLabel || 'f').trim() || 'f';
  const showFormula = spec.setsShowFormulaBar !== false;
  const showCodomainHighlight = spec.setsFunctionShowCodomain !== false;
  const colA = style.isGray ? style.inkColor : spec.setsColorA || style.palette[0];
  const colB = style.isGray ? style.mutedColor : spec.setsColorB || style.palette[1];
  const arrowCol = style.isGray ? style.inkColor : spec.setsHighlightColor || style.palette[0];

  const analysis = analyzeVennFunctionRelation(
    spec.setsElementsA,
    spec.setsElementsB,
    spec.setsFunctionPairs || []
  );

  const W = Math.max(460, spec.widthPx || 640);
  const H = Math.max(300, spec.heightPx || 390);
  const padT = spec.title ? 46 : 24;
  const formulaH = showFormula ? 40 : 14;
  const areaH = H - padT - formulaH - 10;
  const cy = padT + areaH / 2 + 8;

  const spread = Math.max(0.65, Math.min(1.45, spec.setsCircleSpread ?? 1));
  const offsetX = Math.max(-90, Math.min(90, spec.setsOffsetX ?? 0));
  const elemSpacing = Math.max(0.65, Math.min(1.85, spec.setsElementSpacing ?? 1));

  const halfDist = Math.min(W * 0.3, 145 * spread);
  const cxA = W / 2 + offsetX - halfDist;
  const cxB = W / 2 + offsetX + halfDist;
  const rx = Math.min(96, W * 0.165);
  const ry = Math.min(areaH * 0.44, Math.max(88, Math.max(analysis.domain.length, analysis.codomain.length) * 18 * elemSpacing));

  const uid = (spec.figureId || 'fnv').replace(/[^a-zA-Z0-9_-]/g, '').slice(-10) || 'fnv';
  const arrowId = `fnArr-${uid}`;

  const zoomCtx = buildDelimitedZoomContext(
    spec,
    { x: 6, y: spec.title ? 34 : 6, w: W - 12, h: H - (spec.title ? 34 : 6) - (showFormula ? 28 : 6) },
    `fn-${uid}`
  );

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`,
    `<defs><marker id="${arrowId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.2 L 10 5 L 0 8.8 z" fill="${arrowCol}"/></marker></defs>`,
    zoomCtx.clipDef,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`,
    renderTitle(spec, W, 32, style),
  ];

  if (zoomCtx.active) parts.push(zoomCtx.openGroup);

  // Top relation notation f : A -> B
  parts.push(
    `<text x="${(W / 2 + offsetX).toFixed(1)}" y="${(cy - ry - 12).toFixed(1)}" text-anchor="middle" font-size="${style.fs(14)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, arrowCol)}">${escXml(fnName)} : ${escXml(lblA)} → ${escXml(lblB)}</text>`
  );

  // Domain & Codomain Ovals
  parts.push(
    `<ellipse cx="${cxA.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${colA}" fill-opacity="0.06" stroke="${colA}" stroke-width="2.3"/>`
  );
  parts.push(
    `<ellipse cx="${cxB.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${colB}" fill-opacity="0.06" stroke="${colB}" stroke-width="2.3"/>`
  );

  // Set Headers
  parts.push(
    `<text x="${cxA.toFixed(1)}" y="${(cy - ry - 10).toFixed(1)}" text-anchor="middle" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colA)}">${escXml(lblA)}</text>`
  );
  parts.push(
    `<text x="${cxB.toFixed(1)}" y="${(cy - ry - 10).toFixed(1)}" text-anchor="middle" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colB)}">${escXml(lblB)}</text>`
  );

  // Element positions
  const domPos = new Map<string, { x: number; y: number }>();
  const codPos = new Map<string, { x: number; y: number }>();

  const domStep = Math.min((ry * 1.58) / Math.max(1, analysis.domain.length), 32 * elemSpacing);
  const domStartY = cy - ((analysis.domain.length - 1) * domStep) / 2;
  analysis.domain.forEach((el, i) => {
    const ey = domStartY + i * domStep;
    const dotX = cxA + rx * 0.28;
    domPos.set(el, { x: dotX, y: ey });
    parts.push(`<circle cx="${dotX.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.4" fill="${colA}"/>`);
    parts.push(
      `<text x="${(dotX - 10).toFixed(1)}" y="${(ey + 4).toFixed(1)}" text-anchor="end" font-size="${style.fs(12.5)}" font-weight="600" fill="${resolveTextColor(style, style.inkColor)}">${escXml(el.slice(0, 8))}</text>`
    );
  });

  const codStep = Math.min((ry * 1.58) / Math.max(1, analysis.codomain.length), 32 * elemSpacing);
  const codStartY = cy - ((analysis.codomain.length - 1) * codStep) / 2;
  analysis.codomain.forEach((el, i) => {
    const ey = codStartY + i * codStep;
    const dotX = cxB - rx * 0.28;
    const inImg = analysis.imageSet.includes(el);
    codPos.set(el, { x: dotX, y: ey });
    if (showCodomainHighlight && inImg) {
      parts.push(
        `<circle cx="${dotX.toFixed(1)}" cy="${ey.toFixed(1)}" r="6.8" fill="${arrowCol}" fill-opacity="0.16" stroke="${arrowCol}" stroke-opacity="0.45" stroke-width="1"/>`
      );
    }
    parts.push(`<circle cx="${dotX.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.4" fill="${colB}"/>`);
    parts.push(
      `<text x="${(dotX + 10).toFixed(1)}" y="${(ey + 4).toFixed(1)}" text-anchor="start" font-size="${style.fs(12.5)}" font-weight="600" fill="${resolveTextColor(style, style.inkColor)}">${escXml(el.slice(0, 8))}</text>`
    );
  });

  // Curved arrows for each (from -> to) mapping
  analysis.validPairs.forEach((pair, idx) => {
    const p1 = domPos.get(pair.from);
    const p2 = codPos.get(pair.to);
    if (!p1 || !p2) return;
    const sx = p1.x + 6;
    const sy = p1.y;
    const ex = p2.x - 8;
    const ey = p2.y;
    const midX = (sx + ex) / 2;
    const curveLift = ((idx % 3) - 1) * 14 + (sy === ey ? -10 : 0);
    const midY = (sy + ey) / 2 + curveLift;
    parts.push(
      `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${arrowCol}" stroke-width="2" marker-end="url(#${arrowId})"/>`
    );
  });

  const customFnTextSvg = renderCustomDrawingTextsSvg(
    spec,
    { x: 16, y: padT, w: W - 32, h: H - padT - formulaH - 10 },
    style,
    zoomCtx
  );
  if (customFnTextSvg) parts.push(customFnTextSvg);

  if (zoomCtx.active) {
    parts.push(zoomCtx.closeGroup);
    parts.push(zoomCtx.frameRect(style.frameStroke));
  }

  if (showFormula) {
    const cdText = analysis.imageSet.length > 0 ? `{ ${analysis.imageSet.join(', ')} }` : '∅';
    const summary = `CD(${fnName}) = ${cdText}  •  ${analysis.classification}`;
    parts.push(
      `<text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-size="${style.fs(11.8)}" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">${escXml(summary)}</text>`
    );
  }

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}

export function renderSetsVennSvg(
  spec: ChartBuilderSpec,
  style: DiagramVisualStyle
): { svg: string; errors: string[] } {
  if (spec.setsDiagramMode === 'function') {
    return renderSetsFunctionArrowSvg(spec, style);
  }

  const count: 2 | 3 = spec.setsCount === 3 ? 3 : 2;
  const op: SetOperationKind = spec.setsOperation || 'intersection';
  const lblA = (spec.setsLabelA || 'A').trim() || 'A';
  const lblB = (spec.setsLabelB || 'B').trim() || 'B';
  const lblC = (spec.setsLabelC || 'C').trim() || 'C';
  const lblU = (spec.setsUniverseLabel || 'U').trim() || 'U';
  const mode = spec.setsContentMode || 'elements';
  const showDots = spec.setsShowElementDots !== false;
  const shadingStyle = spec.setsShadingStyle || 'both';
  const showFormula = spec.setsShowFormulaBar !== false;
  const spread = Math.max(0.55, Math.min(1.45, spec.setsCircleSpread ?? 1));
  const offsetX = Math.max(-90, Math.min(90, spec.setsOffsetX ?? 0));
  const elemSpacing = Math.max(0.65, Math.min(1.9, spec.setsElementSpacing ?? 1));

  const colA = style.isGray ? style.inkColor : spec.setsColorA || style.palette[0];
  const colB = style.isGray ? style.mutedColor : spec.setsColorB || style.palette[1];
  const colC = style.isGray ? style.inkColor : spec.setsColorC || style.palette[2];
  const hiCol = style.isGray ? style.inkColor : spec.setsHighlightColor || style.palette[0];

  const analysis = computeSetRegionsAndResult(spec);

  const W = Math.max(440, spec.widthPx || 640);
  const H = Math.max(290, spec.heightPx || 390);
  const padT = spec.title ? 40 : 18;
  const formulaH = showFormula ? 34 : 12;
  const uX = 36;
  const uY = padT;
  const uW = W - 72;
  const uH = H - padT - formulaH - 8;

  // Deterministic unique prefix per chart so multiple diagrams never share mask/pattern IDs
  const uid = (spec.figureId || 'venn')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(-12) || 'venn';

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${style.bgColor}; font-family: ${style.fontCss};">`,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${style.bgColor}"/>`,
    renderTitle(spec, W, uX, style),
  ];

  // Geometry definitions (respecting user spread and left/right horizontal offset)
  const uCx = uX + uW / 2 + offsetX;
  const uCy = uY + uH / 2;

  const isDisjoint = count === 2 && op === 'disjoint';
  const isSubset = count === 2 && op === 'subset';

  let cAx = uCx;
  let cAy = uCy + 4;
  let rA = Math.min(uW * 0.25, uH * 0.36);

  let cBx = uCx;
  let cBy = uCy + 4;
  let rB = rA;

  let cCx = uCx;
  let cCy = uCy;
  let rC = rA;

  if (count === 2) {
    if (isDisjoint) {
      rA = Math.min(uW * 0.2, uH * 0.34);
      rB = rA;
      cAx = uCx - rA * 1.3 * spread;
      cBx = uCx + rB * 1.3 * spread;
    } else if (isSubset) {
      rA = Math.min(uW * 0.28, uH * 0.38);
      rB = rA * 0.56;
      cAx = uCx;
      cBx = uCx + rA * 0.14 * spread;
      cBy = uCy + 6;
    } else {
      rA = Math.min(uW * 0.25, uH * 0.37);
      rB = rA;
      cAx = uCx - rA * 0.58 * spread;
      cBx = uCx + rB * 0.58 * spread;
    }
  } else {
    // Classic 3-set symmetric Venn layout
    const r3 = Math.min(uW * 0.21, uH * 0.27);
    rA = r3;
    rB = r3;
    rC = r3;
    const offset = r3 * 0.62 * spread;
    cAx = uCx - offset * 0.92;
    cAy = uCy - offset * 0.45 + 6;
    cBx = uCx + offset * 0.92;
    cBy = uCy - offset * 0.45 + 6;
    cCx = uCx;
    cCy = uCy + offset * 0.85 + 6;
  }

  // <defs>: hatching pattern + exact boolean atomic region masks
  const hatchId = `hatch-${uid}`;
  const defs: string[] = [
    `<defs>`,
    `<pattern id="${hatchId}" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">`,
    `<line x1="0" y1="0" x2="0" y2="8" stroke="${hiCol}" stroke-opacity="0.45" stroke-width="1.8"/>`,
    `</pattern>`,
  ];

  const makeMask = (key: SetRegionKey) => {
    const incA = key === 'A' || key === 'AB' || key === 'AC' || key === 'ABC';
    const incB =
      key === 'B' || key === 'AB' || key === 'BC' || key === 'ABC';
    const incC = count === 3 && (key === 'C' || key === 'AC' || key === 'BC' || key === 'ABC');
    const isOut = key === 'U';

    const elems: string[] = [];
    if (isOut) {
      elems.push(`<rect x="${uX}" y="${uY}" width="${uW}" height="${uH}" rx="10" fill="white"/>`);
      elems.push(`<circle cx="${cAx.toFixed(2)}" cy="${cAy.toFixed(2)}" r="${rA.toFixed(2)}" fill="black"/>`);
      elems.push(`<circle cx="${cBx.toFixed(2)}" cy="${cBy.toFixed(2)}" r="${rB.toFixed(2)}" fill="black"/>`);
      if (count === 3) {
        elems.push(`<circle cx="${cCx.toFixed(2)}" cy="${cCy.toFixed(2)}" r="${rC.toFixed(2)}" fill="black"/>`);
      }
    } else if (isSubset) {
      if (key === 'B') {
        elems.push(`<circle cx="${cBx.toFixed(2)}" cy="${cBy.toFixed(2)}" r="${rB.toFixed(2)}" fill="white"/>`);
      } else if (key === 'A') {
        elems.push(`<circle cx="${cAx.toFixed(2)}" cy="${cAy.toFixed(2)}" r="${rA.toFixed(2)}" fill="white"/>`);
        elems.push(`<circle cx="${cBx.toFixed(2)}" cy="${cBy.toFixed(2)}" r="${rB.toFixed(2)}" fill="black"/>`);
      }
    } else {
      // Exact intersection of included circles minus excluded circles
      const included: { cx: number; cy: number; r: number }[] = [];
      const excluded: { cx: number; cy: number; r: number }[] = [];
      if (incA) included.push({ cx: cAx, cy: cAy, r: rA });
      else excluded.push({ cx: cAx, cy: cAy, r: rA });

      if (incB) included.push({ cx: cBx, cy: cBy, r: rB });
      else excluded.push({ cx: cBx, cy: cBy, r: rB });

      if (count === 3) {
        if (incC) included.push({ cx: cCx, cy: cCy, r: rC });
        else excluded.push({ cx: cCx, cy: cCy, r: rC });
      }

      // Use nested SVG clipPaths for exact intersection when >= 2 included circles
      if (included.length === 1) {
        elems.push(
          `<circle cx="${included[0].cx.toFixed(2)}" cy="${included[0].cy.toFixed(2)}" r="${included[0].r.toFixed(2)}" fill="white"/>`
        );
      } else if (included.length === 2) {
        const clipId = `clip2-${uid}-${key}`;
        defs.push(
          `<clipPath id="${clipId}"><circle cx="${included[0].cx.toFixed(2)}" cy="${included[0].cy.toFixed(2)}" r="${included[0].r.toFixed(2)}"/></clipPath>`
        );
        elems.push(
          `<circle cx="${included[1].cx.toFixed(2)}" cy="${included[1].cy.toFixed(2)}" r="${included[1].r.toFixed(2)}" clip-path="url(#${clipId})" fill="white"/>`
        );
      } else if (included.length === 3) {
        const clip1 = `clip3a-${uid}-${key}`;
        const clip2 = `clip3b-${uid}-${key}`;
        defs.push(
          `<clipPath id="${clip1}"><circle cx="${included[0].cx.toFixed(2)}" cy="${included[0].cy.toFixed(2)}" r="${included[0].r.toFixed(2)}"/></clipPath>`,
          `<clipPath id="${clip2}"><circle cx="${included[1].cx.toFixed(2)}" cy="${included[1].cy.toFixed(2)}" r="${included[1].r.toFixed(2)}"/></clipPath>`
        );
        elems.push(
          `<g clip-path="url(#${clip1})"><circle cx="${included[2].cx.toFixed(2)}" cy="${included[2].cy.toFixed(2)}" r="${included[2].r.toFixed(2)}" clip-path="url(#${clip2})" fill="white"/></g>`
        );
      }
      excluded.forEach((ex) => {
        elems.push(
          `<circle cx="${ex.cx.toFixed(2)}" cy="${ex.cy.toFixed(2)}" r="${ex.r.toFixed(2)}" fill="black"/>`
        );
      });
    }

    defs.push(
      `<mask id="mask-${uid}-${key}" x="0" y="0" width="${W}" height="${H}" maskUnits="userSpaceOnUse">${elems.join('')}</mask>`
    );
  };

  analysis.activeRegions.forEach(makeMask);
  defs.push(`</defs>`);
  parts.push(defs.join('\n'));

  const vennZoomCtx = buildDelimitedZoomContext(
    spec,
    { x: uX - 4, y: uY - 4, w: uW + 8, h: uH + 8 },
    `vn-${uid}`
  );
  parts.push(vennZoomCtx.clipDef);
  if (vennZoomCtx.active) parts.push(vennZoomCtx.openGroup);

  // Outer Universe box (U)
  const uFill = style.darkCanvas ? '#0F172A' : '#FAFAFA';
  parts.push(
    `<rect x="${uX}" y="${uY}" width="${uW}" height="${uH}" rx="10" fill="${uFill}" stroke="${style.inkColor}" stroke-width="1.8"/>`
  );

  // Subtle unshaded base tints inside circles so Venn structure reads clearly even with op='none'
  parts.push(
    `<circle cx="${cAx.toFixed(2)}" cy="${cAy.toFixed(2)}" r="${rA.toFixed(2)}" fill="${colA}" fill-opacity="0.05"/>`
  );
  parts.push(
    `<circle cx="${cBx.toFixed(2)}" cy="${cBy.toFixed(2)}" r="${rB.toFixed(2)}" fill="${colB}" fill-opacity="0.05"/>`
  );
  if (count === 3) {
    parts.push(
      `<circle cx="${cCx.toFixed(2)}" cy="${cCy.toFixed(2)}" r="${rC.toFixed(2)}" fill="${colC}" fill-opacity="0.05"/>`
    );
  }

  // Active shaded regions (soft fill + textbook diagonal hatch)
  analysis.activeRegions.forEach((key) => {
    if (shadingStyle === 'fill' || shadingStyle === 'both') {
      parts.push(
        `<rect x="${uX}" y="${uY}" width="${uW}" height="${uH}" rx="10" fill="${hiCol}" fill-opacity="${shadingStyle === 'fill' ? '0.24' : '0.14'}" mask="url(#mask-${uid}-${key})"/>`
      );
    }
    if (shadingStyle === 'hatch' || shadingStyle === 'both') {
      parts.push(
        `<rect x="${uX}" y="${uY}" width="${uW}" height="${uH}" rx="10" fill="url(#${hatchId})" mask="url(#mask-${uid}-${key})"/>`
      );
    }
  });

  // Crisp Circle Outlines (Portuguese textbook double-clarity rings)
  parts.push(
    `<circle cx="${cAx.toFixed(2)}" cy="${cAy.toFixed(2)}" r="${rA.toFixed(2)}" fill="none" stroke="${colA}" stroke-width="2.3"/>`
  );
  parts.push(
    `<circle cx="${cBx.toFixed(2)}" cy="${cBy.toFixed(2)}" r="${rB.toFixed(2)}" fill="none" stroke="${colB}" stroke-width="2.3"/>`
  );
  if (count === 3) {
    parts.push(
      `<circle cx="${cCx.toFixed(2)}" cy="${cCy.toFixed(2)}" r="${rC.toFixed(2)}" fill="none" stroke="${colC}" stroke-width="2.3"/>`
    );
  }

  // Universe Corner Tag Box [U] (classic Portuguese textbook convention)
  parts.push(
    `<path d="M ${uX + 10} ${uY} L ${uX + 34} ${uY} L ${uX + 34} ${uY + 26} L ${uX} ${uY + 26} L ${uX} ${uY + 10} Q ${uX} ${uY} ${uX + 10} ${uY} Z" fill="${style.bgColor}" stroke="${style.inkColor}" stroke-width="1.4"/>`
  );
  parts.push(
    `<text x="${uX + 17}" y="${uY + 17.5}" text-anchor="middle" font-size="${style.fs(13.5)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">${escXml(lblU)}</text>`
  );

  // Set Labels (A, B, C) placed cleanly outside circle borders
  if (count === 2) {
    if (isSubset) {
      parts.push(
        `<text x="${(cAx - rA - 12).toFixed(1)}" y="${(cAy - rA * 0.45).toFixed(1)}" text-anchor="end" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colA)}">${escXml(lblA)}</text>`
      );
      parts.push(
        `<text x="${(cBx + rB + 8).toFixed(1)}" y="${(cBy - rB * 0.55).toFixed(1)}" text-anchor="start" font-size="${style.fs(14)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colB)}">${escXml(lblB)}</text>`
      );
    } else {
      parts.push(
        `<text x="${(cAx - rA * 0.78).toFixed(1)}" y="${(cAy - rA * 0.78).toFixed(1)}" text-anchor="end" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colA)}">${escXml(lblA)}</text>`
      );
      parts.push(
        `<text x="${(cBx + rB * 0.78).toFixed(1)}" y="${(cBy - rB * 0.78).toFixed(1)}" text-anchor="start" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colB)}">${escXml(lblB)}</text>`
      );
    }
  } else {
    parts.push(
      `<text x="${(cAx - rA * 0.85).toFixed(1)}" y="${(cAy - rA * 0.7).toFixed(1)}" text-anchor="end" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colA)}">${escXml(lblA)}</text>`
    );
    parts.push(
      `<text x="${(cBx + rB * 0.85).toFixed(1)}" y="${(cBy - rB * 0.7).toFixed(1)}" text-anchor="start" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colB)}">${escXml(lblB)}</text>`
    );
    parts.push(
      `<text x="${(cCx + rC * 0.92).toFixed(1)}" y="${(cCy + rC * 0.85).toFixed(1)}" text-anchor="start" font-size="${style.fs(15)}" font-style="italic" font-weight="bold" fill="${resolveTextColor(style, colC)}">${escXml(lblC)}</text>`
    );
  }

  // Element / Cardinality placement inside each region
  if (count === 2) {
    if (isDisjoint) {
      drawRegionContent(parts, analysis.regions.A, cAx, cAy, rA * 1.4, mode, showDots, colA, style, elemSpacing);
      drawRegionContent(parts, analysis.regions.B, cBx, cBy, rB * 1.4, mode, showDots, colB, style, elemSpacing);
    } else if (isSubset) {
      drawRegionContent(
        parts,
        analysis.regions.A,
        cAx - rA * 0.56,
        cAy,
        rA * 0.65,
        mode,
        showDots,
        colA,
        style,
        elemSpacing
      );
      drawRegionContent(parts, analysis.regions.B, cBx, cBy, rB * 1.4, mode, showDots, colB, style, elemSpacing);
    } else {
      drawRegionContent(
        parts,
        analysis.regions.A,
        cAx - rA * 0.45,
        cAy,
        rA * 0.85,
        mode,
        showDots,
        colA,
        style,
        elemSpacing
      );
      drawRegionContent(
        parts,
        analysis.regions.AB,
        uCx,
        cAy,
        rA * 0.72,
        mode,
        showDots,
        hiCol,
        style,
        elemSpacing
      );
      drawRegionContent(
        parts,
        analysis.regions.B,
        cBx + rB * 0.45,
        cBy,
        rB * 0.85,
        mode,
        showDots,
        colB,
        style,
        elemSpacing
      );
    }
    drawRegionContent(
      parts,
      analysis.regions.U,
      uX + uW - 44,
      uY + uH - 26,
      74,
      mode,
      showDots,
      style.mutedColor,
      style,
      elemSpacing
    );
  } else {
    // 3-set safe centroids
    const r3 = rA;
    drawRegionContent(
      parts,
      analysis.regions.A,
      cAx - r3 * 0.48,
      cAy - r3 * 0.3,
      62,
      mode,
      showDots,
      colA,
      style,
      elemSpacing
    );
    drawRegionContent(
      parts,
      analysis.regions.B,
      cBx + r3 * 0.48,
      cBy - r3 * 0.3,
      62,
      mode,
      showDots,
      colB,
      style,
      elemSpacing
    );
    drawRegionContent(
      parts,
      analysis.regions.C,
      cCx,
      cCy + r3 * 0.5,
      68,
      mode,
      showDots,
      colC,
      style,
      elemSpacing
    );
    drawRegionContent(
      parts,
      analysis.regions.AB,
      uCx,
      cAy - r3 * 0.32,
      46,
      mode,
      showDots,
      hiCol,
      style,
      elemSpacing
    );
    drawRegionContent(
      parts,
      analysis.regions.AC,
      (cAx + cCx) / 2 - r3 * 0.25,
      (cAy + cCy) / 2 + r3 * 0.14,
      46,
      mode,
      showDots,
      hiCol,
      style,
      elemSpacing
    );
    drawRegionContent(
      parts,
      analysis.regions.BC,
      (cBx + cCx) / 2 + r3 * 0.25,
      (cBy + cCy) / 2 + r3 * 0.14,
      46,
      mode,
      showDots,
      hiCol,
      style,
      elemSpacing
    );
    drawRegionContent(
      parts,
      analysis.regions.ABC,
      uCx,
      (cAy + cBy + cCy) / 3 + 4,
      42,
      mode,
      showDots,
      hiCol,
      style,
      elemSpacing
    );
    drawRegionContent(
      parts,
      analysis.regions.U,
      uX + uW - 46,
      uY + uH - 26,
      74,
      mode,
      showDots,
      style.mutedColor,
      style,
      elemSpacing
    );
  }

  const customVennTextSvg = renderCustomDrawingTextsSvg(
    spec,
    { x: uX, y: uY, w: uW, h: uH },
    style,
    vennZoomCtx
  );
  if (customVennTextSvg) parts.push(customVennTextSvg);

  if (vennZoomCtx.active) {
    parts.push(vennZoomCtx.closeGroup);
    parts.push(vennZoomCtx.frameRect(style.frameStroke));
  }

  // Bottom Formula Bar (e.g. A ∩ B = { 3, 4 })
  if (showFormula) {
    parts.push(
      `<text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-size="${style.fs(13)}" font-weight="bold" fill="${resolveTextColor(style, style.inkColor)}">${escXml(analysis.formulaText)}</text>`
    );
  }

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), errors: [] };
}
