import type {
  ChartCustomTextItem,
  CustomArrowItem,
  DrawingArrowHeadStyle,
  DrawingArrowTailStyle,
} from '../types/editor';

export interface AnnotationBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AnnotationZoomContext {
  active: boolean;
  box: AnnotationBox;
  zoom: number;
  panX: number;
  panY: number;
}

export interface AnnotationRenderStyle {
  isGray: boolean;
  inkColor: string;
  bgColor: string;
  fontCss?: string;
  fs: (px: number) => number;
  tc?: (fallback: string) => string;
  customTextColor?: string | null;
}

export interface CustomArrowOverlayMetric {
  id: string;
  sx: number;
  sy: number;
  bw: number;
  bh: number;
  len: number;
  rot: number;
}

export interface CustomTextOverlayAppearance {
  showPoint: boolean;
}

export interface CustomArrowOverlayAppearance {
  showPoint: boolean;
  showBox: boolean;
  boxOpacity: number;
  allowHoverOutline: boolean;
  boxInlineStyle: {
    borderStyle?: 'dashed' | 'none';
    borderWidth?: string;
    borderColor?: string;
    backgroundColor?: string;
  };
}

export function resolveCustomTextOverlayAppearance(
  item: Pick<ChartCustomTextItem, 'hidePoint'>
): CustomTextOverlayAppearance {
  return {
    showPoint: item.hidePoint !== true,
  };
}

export function resolveCustomArrowOverlayAppearance(
  item: Pick<CustomArrowItem, 'hidePoint' | 'hideBox' | 'boxOpacity'>,
  isSelected: boolean
): CustomArrowOverlayAppearance {
  const showPoint = item.hidePoint !== true;
  const rawOpacity =
    typeof item.boxOpacity === 'number' && Number.isFinite(item.boxOpacity)
      ? clamp(item.boxOpacity, 0, 1)
      : 1;
  const boxOpacity = item.hideBox === true ? 0 : rawOpacity;
  const showBox = item.hideBox !== true && boxOpacity > 0;

  if (!showBox) {
    return {
      showPoint,
      showBox: false,
      boxOpacity: 0,
      allowHoverOutline: false,
      boxInlineStyle: {
        borderStyle: 'none',
        borderWidth: '0px',
        borderColor: 'transparent',
        backgroundColor: 'transparent',
      },
    };
  }

  if (isSelected) {
    return {
      showPoint,
      showBox: true,
      boxOpacity,
      allowHoverOutline: false,
      boxInlineStyle: {
        borderStyle: 'dashed',
        borderWidth: '1px',
        borderColor: `rgba(5, 150, 105, ${boxOpacity.toFixed(2)})`,
        backgroundColor: `rgba(16, 185, 129, ${(0.08 * boxOpacity).toFixed(3)})`,
      },
    };
  }

  return {
    showPoint,
    showBox: true,
    boxOpacity,
    allowHoverOutline: true,
    boxInlineStyle: {},
  };
}

export function escAnnotationXml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function unescAnnotationXml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

function resolveColor(style: AnnotationRenderStyle, fallback: string): string {
  if (style.tc) return style.tc(fallback);
  return style.customTextColor || fallback;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function renderCustomTextItemsSvg(
  items: ChartCustomTextItem[] | undefined,
  drawingBox: AnnotationBox,
  style: AnnotationRenderStyle,
  zoomCtx?: AnnotationZoomContext
): string {
  if (!items || items.length === 0) return '';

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
          ? clamp(item.fontSize, 8, 48)
          : 13;
      const fSize = style.fs(baseSize);
      const col = resolveColor(style, style.isGray ? style.inkColor : item.color || style.inkColor);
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
        `<g data-custom-text-id="${escAnnotationXml(item.id)}" data-sx="${sx.toFixed(1)}" data-sy="${sy.toFixed(1)}" data-bw="${bw.toFixed(1)}" data-bh="${bh.toFixed(1)}" transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${rot.toFixed(1)})">`
      );

      if (hasBg) {
        const rectW = Math.max(22, maxLen * fSize * 0.6 + 14);
        const rectH = totalH + 8;
        out.push(
          `<rect x="${(-rectW / 2).toFixed(1)}" y="${(-rectH / 2).toFixed(1)}" width="${rectW.toFixed(1)}" height="${rectH.toFixed(1)}" rx="4" fill="${escAnnotationXml(item.bgColor!)}" fill-opacity="0.92" stroke="${col}" stroke-opacity="0.32" stroke-width="1"/>`
        );
      }

      const weightAttr = item.bold ? ' font-weight="bold"' : '';
      const styleAttr = item.italic ? ' font-style="italic"' : '';
      const haloAttr = useHalo
        ? ` stroke="${style.bgColor}" stroke-width="3.8" paint-order="stroke" stroke-linejoin="round"`
        : '';
      const fontFamilyAttr = style.fontCss ? ` font-family="${escAnnotationXml(style.fontCss)}"` : '';

      const tspans = lines
        .map((ln, idx) => {
          const ly = firstBaseY + idx * lineH;
          return `<tspan x="0" y="${ly.toFixed(1)}">${escAnnotationXml(ln || ' ')}</tspan>`;
        })
        .join('');

      out.push(
        `<text text-anchor="middle" font-size="${fSize.toFixed(1)}" fill="${col}"${fontFamilyAttr}${weightAttr}${styleAttr}${haloAttr}>${tspans}</text>`
      );
      out.push(`</g>`);
      return out.join('');
    })
    .filter(Boolean)
    .join('\n');
}

function needsTipTrim(cap: DrawingArrowHeadStyle | DrawingArrowTailStyle): boolean {
  return cap === 'triangle' || cap === 'stealth' || cap === 'diamond';
}

function renderArrowCapSvg(
  x: number,
  y: number,
  angleDeg: number,
  cap: DrawingArrowHeadStyle | DrawingArrowTailStyle,
  headLen: number,
  strokeWidth: number,
  color: string
): string {
  if (cap === 'none') return '';
  const tf = `translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`;
  const h = headLen;
  switch (cap) {
    case 'triangle': {
      const hw = h * 0.44;
      return `<polygon transform="${tf}" points="0,0 ${(-h).toFixed(2)},${(-hw).toFixed(2)} ${(-h).toFixed(2)},${hw.toFixed(2)}" fill="${color}"/>`;
    }
    case 'stealth': {
      const len = h * 1.12;
      const hw = h * 0.45;
      const notch = h * 0.72;
      return `<polygon transform="${tf}" points="0,0 ${(-len).toFixed(2)},${(-hw).toFixed(2)} ${(-notch).toFixed(2)},0 ${(-len).toFixed(2)},${hw.toFixed(2)}" fill="${color}"/>`;
    }
    case 'open': {
      const len = h * 0.85;
      const hw = h * 0.44;
      return `<path transform="${tf}" d="M ${(-len).toFixed(2)} ${(-hw).toFixed(2)} L 0 0 L ${(-len).toFixed(2)} ${hw.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    case 'diamond': {
      const halfLen = h * 0.58;
      const hw = h * 0.36;
      return `<polygon transform="${tf}" points="0,0 ${(-halfLen).toFixed(2)},${(-hw).toFixed(2)} ${(-halfLen * 2).toFixed(2)},0 ${(-halfLen).toFixed(2)},${hw.toFixed(2)}" fill="${color}"/>`;
    }
    case 'dot': {
      const r = Math.max(2.4, h * 0.3);
      return `<circle transform="${tf}" cx="${(-r * 0.4).toFixed(2)}" cy="0" r="${r.toFixed(2)}" fill="${color}"/>`;
    }
    case 'bar': {
      const hw = h * 0.48;
      return `<line transform="${tf}" x1="0" y1="${(-hw).toFixed(2)}" x2="0" y2="${hw.toFixed(2)}" stroke="${color}" stroke-width="${Math.max(1.5, strokeWidth).toFixed(2)}" stroke-linecap="round"/>`;
    }
    default:
      return '';
  }
}

export function renderCustomArrowItemsSvg(
  items: CustomArrowItem[] | undefined,
  drawingBox: AnnotationBox,
  style: AnnotationRenderStyle,
  zoomCtx?: AnnotationZoomContext
): string {
  if (!items || items.length === 0) return '';

  const bw = Math.max(40, drawingBox.w);
  const bh = Math.max(40, drawingBox.h);
  const zCx = zoomCtx ? zoomCtx.box.x + zoomCtx.box.w / 2 : 0;
  const zCy = zoomCtx ? zoomCtx.box.y + zoomCtx.box.h / 2 : 0;

  return items
    .map((item) => {
      const xPct = Number.isFinite(item.xPct) ? item.xPct : 50;
      const yPct = Number.isFinite(item.yPct) ? item.yPct : 50;
      const lengthPx = clamp(Number.isFinite(item.lengthPx) ? item.lengthPx : 90, 16, 600);
      const rot = Number.isFinite(item.rotation) ? item.rotation : 0;
      const curvature = clamp(Number.isFinite(item.curvature) ? item.curvature : 0, -220, 220);
      const strokeWidth = clamp(Number.isFinite(item.strokeWidth) ? item.strokeWidth : 2, 0.8, 12);
      const headScale = clamp(Number.isFinite(item.headSize) ? item.headSize! : 1, 0.5, 2.5);
      const opacity = clamp(Number.isFinite(item.opacity) ? item.opacity! : 1, 0.15, 1);
      const headStyle: DrawingArrowHeadStyle = item.headStyle || 'triangle';
      const tailStyle: DrawingArrowTailStyle = item.tailStyle || 'none';
      const lineStyle = item.lineStyle || 'solid';

      const color = style.isGray
        ? style.inkColor
        : item.color || style.inkColor || '#0F172A';

      const cx = drawingBox.x + (xPct / 100) * bw;
      const cy = drawingBox.y + (yPct / 100) * bh;
      const sx = zoomCtx?.active ? zCx + (cx - zCx - zoomCtx.panX) * zoomCtx.zoom : cx;
      const sy = zoomCtx?.active ? zCy + (cy - zCy - zoomCtx.panY) * zoomCtx.zoom : cy;

      const halfL = lengthPx / 2;
      const headLen = Math.max(7, (7 + strokeWidth * 1.9) * headScale);

      // Control point at (0, 2 * curvature) makes midpoint deflection equal `curvature` px.
      const ctrlY = Math.abs(curvature) < 0.5 ? 0 : 2 * curvature;

      const endDx = halfL;
      const endDy = -ctrlY;
      const endNorm = Math.hypot(endDx, endDy) || 1;
      const endUnitX = endDx / endNorm;
      const endUnitY = endDy / endNorm;
      const endAngleDeg = (Math.atan2(endUnitY, endUnitX) * 180) / Math.PI;

      const startOutDx = -halfL;
      const startOutDy = -ctrlY;
      const startNorm = Math.hypot(startOutDx, startOutDy) || 1;
      const startOutUnitX = startOutDx / startNorm;
      const startOutUnitY = startOutDy / startNorm;
      const startAngleDeg = (Math.atan2(startOutUnitY, startOutUnitX) * 180) / Math.PI;

      const trimEnd = needsTipTrim(headStyle) ? Math.min(lengthPx * 0.25, headLen * 0.65) : 0;
      const trimStart = needsTipTrim(tailStyle) ? Math.min(lengthPx * 0.25, headLen * 0.65) : 0;

      const sxPath = -halfL - startOutUnitX * trimStart;
      const syPath = -startOutUnitY * trimStart;
      const exPath = halfL - endUnitX * trimEnd;
      const eyPath = -endUnitY * trimEnd;

      const pathD =
        Math.abs(curvature) < 0.5
          ? `M ${sxPath.toFixed(2)} ${syPath.toFixed(2)} L ${exPath.toFixed(2)} ${eyPath.toFixed(2)}`
          : `M ${sxPath.toFixed(2)} ${syPath.toFixed(2)} Q 0 ${ctrlY.toFixed(2)} ${exPath.toFixed(2)} ${eyPath.toFixed(2)}`;

      let dashAttr = '';
      let capAttr =
        headStyle === 'open' || headStyle === 'none'
          ? ' stroke-linecap="round"'
          : ' stroke-linecap="butt"';
      if (lineStyle === 'dashed') {
        dashAttr = ` stroke-dasharray="${(strokeWidth * 3.4).toFixed(1)} ${(strokeWidth * 2.2).toFixed(1)}"`;
        capAttr = ' stroke-linecap="butt"';
      } else if (lineStyle === 'dotted') {
        dashAttr = ` stroke-dasharray="${Math.max(1.2, strokeWidth * 0.9).toFixed(1)} ${(strokeWidth * 2.2).toFixed(1)}"`;
        capAttr = ' stroke-linecap="round"';
      }

      const headSvg = renderArrowCapSvg(
        halfL,
        0,
        endAngleDeg,
        headStyle,
        headLen,
        strokeWidth,
        color
      );
      const tailSvg = renderArrowCapSvg(
        -halfL,
        0,
        startAngleDeg,
        tailStyle,
        headLen,
        strokeWidth,
        color
      );

      return [
        `<g data-custom-arrow-id="${escAnnotationXml(item.id)}" data-sx="${sx.toFixed(1)}" data-sy="${sy.toFixed(1)}" data-bw="${bw.toFixed(1)}" data-bh="${bh.toFixed(1)}" data-len="${lengthPx.toFixed(1)}" data-rot="${rot.toFixed(1)}" data-curv="${curvature.toFixed(1)}" data-line="${lineStyle}" data-head="${headStyle}" data-tail="${tailStyle}" transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${rot.toFixed(1)})" opacity="${opacity.toFixed(2)}">`,
        `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(2)}"${dashAttr}${capAttr}/>`,
        headSvg,
        tailSvg,
        `</g>`,
      ]
        .filter(Boolean)
        .join('');
    })
    .join('\n');
}

export function extractCustomArrowOverlayPositions(svg: string): {
  viewBoxW: number;
  viewBoxH: number;
  items: CustomArrowOverlayMetric[];
} {
  const vbMatch = svg.match(/viewBox="[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)"/);
  const viewBoxW = vbMatch ? Number(vbMatch[1]) || 640 : 640;
  const viewBoxH = vbMatch ? Number(vbMatch[2]) || 400 : 400;
  const items: CustomArrowOverlayMetric[] = [];
  const re =
    /data-custom-arrow-id="([^"]+)"\s+data-sx="([-\d.]+)"\s+data-sy="([-\d.]+)"\s+data-bw="([\d.]+)"\s+data-bh="([\d.]+)"\s+data-len="([\d.]+)"\s+data-rot="([-\d.]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    items.push({
      id: unescAnnotationXml(m[1]),
      sx: Number(m[2]),
      sy: Number(m[3]),
      bw: Number(m[4]),
      bh: Number(m[5]),
      len: Number(m[6]),
      rot: Number(m[7]),
    });
  }
  return { viewBoxW, viewBoxH, items };
}

export interface WrappedEquationSvgResult {
  svg: string;
  width: number;
  height: number;
}

/**
 * Wraps a MathJax SVG into a fixed pixel-coordinate SVG canvas with generous padding,
 * optional equation numbering label, and full support for customTexts & customArrows.
 */
export function buildCompositeEquationSvg(
  mathSvg: string,
  opts: {
    customTexts?: ChartCustomTextItem[];
    customArrows?: CustomArrowItem[];
    paddingX?: number;
    paddingY?: number;
    minWidth?: number;
    minHeight?: number;
    backgroundColor?: string;
    label?: string;
  } = {}
): WrappedEquationSvgResult {
  const vbMatch = /viewBox=["']([^"']+)["']/.exec(mathSvg);
  const wExMatch = /width=["']([\d.]+)ex["']/.exec(mathSvg);
  const hExMatch = /height=["']([\d.]+)ex["']/.exec(mathSvg);

  let vbStr = '0 -700 2000 1000';
  let aspect = 0.45;
  if (vbMatch) {
    vbStr = vbMatch[1].trim();
    const parts = vbStr.split(/\s+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      aspect = parts[3] / parts[2];
    }
  }

  const exScale = 11;
  const rawEqW = wExMatch && Number(wExMatch[1]) > 0 ? Number(wExMatch[1]) * exScale : 240;
  const eqW = clamp(rawEqW, 44, 580);
  const eqHFromEx = hExMatch && Number(hExMatch[1]) > 0 ? Number(hExMatch[1]) * exScale : NaN;
  const eqH = Number.isFinite(eqHFromEx) && eqHFromEx > 6 ? eqHFromEx : clamp(eqW * aspect, 28, 360);

  const hasLabel = !!(opts.label && opts.label.trim());
  const padX = opts.paddingX ?? 88;
  const padY = opts.paddingY ?? 64;
  const labelReserve = hasLabel ? 52 : 0;

  const minW = opts.minWidth ?? 480;
  const minH = opts.minHeight ?? 190;
  const W = Math.max(minW, Math.round(eqW + padX * 2 + labelReserve));
  const H = Math.max(minH, Math.round(eqH + padY * 2));

  const eqX = (W - labelReserve - eqW) / 2;
  const eqY = (H - eqH) / 2;

  // Strip outer <svg ...> and </svg> to nest cleanly with explicit coordinates
  const innerMatch = mathSvg.match(/^[\s\S]*?<svg\b[^>]*>([\s\S]*)<\/svg>\s*$/i);
  const innerMathContent = innerMatch ? innerMatch[1] : '';

  const bg = opts.backgroundColor || '#FFFFFF';
  const style: AnnotationRenderStyle = {
    isGray: false,
    inkColor: '#0F172A',
    bgColor: bg,
    fontCss: "'Plus Jakarta Sans', 'Source Serif 4', serif",
    fs: (px) => px,
  };

  const drawingBox: AnnotationBox = { x: 16, y: 12, w: W - 32, h: H - 24 };
  const arrowsSvg = renderCustomArrowItemsSvg(opts.customArrows, drawingBox, style);
  const textsSvg = renderCustomTextItemsSvg(opts.customTexts, drawingBox, style);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="background:${bg}; font-family: ${style.fontCss};">`,
    `<rect x="0" y="0" width="${W}" height="${H}" rx="8" fill="${bg}"/>`,
  ];

  if (innerMathContent) {
    parts.push(
      `<svg x="${eqX.toFixed(1)}" y="${eqY.toFixed(1)}" width="${eqW.toFixed(1)}" height="${eqH.toFixed(1)}" viewBox="${escAnnotationXml(vbStr)}" preserveAspectRatio="xMidYMid meet" color="#0F172A" style="color:#0F172A; overflow:visible;">${innerMathContent}</svg>`
    );
  }

  if (hasLabel) {
    parts.push(
      `<text x="${(W - 22).toFixed(1)}" y="${(H / 2 + 5).toFixed(1)}" text-anchor="end" font-family="Georgia, 'Times New Roman', serif" font-size="16" fill="#334155">${escAnnotationXml(opts.label!.trim())}</text>`
    );
  }

  if (arrowsSvg) parts.push(arrowsSvg);
  if (textsSvg) parts.push(textsSvg);

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), width: W, height: H };
}
