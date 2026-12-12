import type {
  ChartCustomTextItem,
  CustomArrowItem,
  EquationFractionSize,
} from '../types/editor';
import { buildCompositeEquationSvg } from './customAnnotations';
import { svgToDataUrl } from './svgUtil';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';
import { mathjax } from 'mathjax-full/js/mathjax.js';
import { SVG } from 'mathjax-full/js/output/svg.js';

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

const texInput = new TeX({ packages: AllPackages });
const svgOutput = new SVG({ fontCache: 'none' });
const mathDocument = mathjax.document('', {
  InputJax: texInput,
  OutputJax: svgOutput,
});

export interface RenderedEquationSvg {
  svg: string;
  dataUrl: string;
  error?: string;
  width?: number;
  height?: number;
}

export function applyFractionSizeToLatex(
  latex: string,
  fractionSize: EquationFractionSize = 'reduced'
): string {
  const replacement = fractionSize === 'normal' ? '\\dfrac' : '\\tfrac';
  return latex.replace(/\\(?:d|t)?frac(?![A-Za-z])/g, replacement);
}

export function renderLatexToSvg(
  latex: string,
  displayMode = true,
  fractionSize: EquationFractionSize = 'reduced'
): RenderedEquationSvg {
  const cleanLatex = (latex || '').trim() || 'x';
  const styledLatex = applyFractionSizeToLatex(cleanLatex, fractionSize);
  try {
    const node = mathDocument.convert(styledLatex, { display: displayMode });
    let svgHtml = adaptor.innerHTML(node);
    // Ensure explicit xmlns so SVG renders reliably inside <img> and DOCX rasterizer
    if (!svgHtml.includes('xmlns=')) {
      svgHtml = svgHtml.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    }
    // Set dark editorial ink color cleanly without creating duplicate style attributes (invalid XML)
    if (!svgHtml.includes('color:#0F172A') && !svgHtml.includes('color="')) {
      if (/<svg\b[^>]*\bstyle=["']/.test(svgHtml)) {
        svgHtml = svgHtml.replace(/(<svg\b[^>]*\bstyle=["'])/, '$1color:#0F172A; ');
      } else {
        svgHtml = svgHtml.replace('<svg ', '<svg style="color:#0F172A;" ');
      }
    }
    const dataUrl = svgToDataUrl(svgHtml);
    return { svg: svgHtml, dataUrl };
  } catch (err) {
    const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 44" width="300" height="44"><text x="8" y="28" font-family="monospace" font-size="14" fill="#991B1B">${cleanLatex.replace(/</g, '&lt;')}</text></svg>`;
    return {
      svg: fallbackSvg,
      dataUrl: svgToDataUrl(fallbackSvg),
      error: err instanceof Error ? err.message : 'Erro de sintaxe LaTeX',
    };
  }
}

export function renderAnnotatedEquationSvg(opts: {
  latex: string;
  displayMode?: boolean;
  fractionSize?: EquationFractionSize;
  customTexts?: ChartCustomTextItem[];
  customArrows?: CustomArrowItem[];
  label?: string;
  forceCompositeCanvas?: boolean;
}): RenderedEquationSvg {
  const base = renderLatexToSvg(
    opts.latex,
    opts.displayMode ?? true,
    opts.fractionSize ?? 'reduced'
  );
  const hasAnnotations =
    (opts.customTexts && opts.customTexts.length > 0) ||
    (opts.customArrows && opts.customArrows.length > 0);
  if (!hasAnnotations && !opts.forceCompositeCanvas) {
    return base;
  }
  const wrapped = buildCompositeEquationSvg(base.svg, {
    customTexts: opts.customTexts,
    customArrows: opts.customArrows,
    label: opts.label,
  });
  return {
    svg: wrapped.svg,
    dataUrl: svgToDataUrl(wrapped.svg),
    error: base.error,
    width: wrapped.width,
    height: wrapped.height,
  };
}

export { svgToDataUrl };

export function parseSvgAspectAndWidth(
  svgString: string,
  defaultWidthPx = 640
): { width: number; height: number } {
  let aspect = 0.45;
  let naturalW = defaultWidthPx;

  const vb = /viewBox=["']([^"']+)["']/.exec(svgString);
  const wPx = /\bwidth=["']([\d.]+)(?:px)?["']/.exec(svgString);
  const hPx = /\bheight=["']([\d.]+)(?:px)?["']/.exec(svgString);

  if (wPx && hPx && Number(wPx[1]) > 0 && Number(hPx[1]) > 0) {
    naturalW = Number(wPx[1]);
    aspect = Number(hPx[1]) / naturalW;
  } else if (vb) {
    const parts = vb[1].trim().split(/\s+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      aspect = parts[3] / parts[2];
    }
  } else {
    const wEx = /width=["']([\d.]+)ex["']/.exec(svgString);
    const hEx = /height=["']([\d.]+)ex["']/.exec(svgString);
    if (wEx && hEx && Number(wEx[1]) > 0) {
      aspect = Number(hEx[1]) / Number(wEx[1]);
    }
  }

  const width = Math.max(120, Math.round(naturalW));
  const height = Math.max(48, Math.round(width * aspect));
  return { width, height };
}

export async function svgStringToPngBytes(
  svgString: string,
  targetWidthPx = 640,
  opts?: { scale?: number; backgroundColor?: string }
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;

  const dims = parseSvgAspectAndWidth(svgString, targetWidthPx);
  const width = Math.max(120, Math.round(targetWidthPx));
  const height = Math.max(48, Math.round(width * (dims.height / dims.width)));
  const scale = Math.max(1, Math.min(4, opts?.scale ?? 2));

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.scale(scale, scale);
        if (opts?.backgroundColor) {
          ctx.fillStyle = opts.backgroundColor;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          blob
            .arrayBuffer()
            .then((buf) => resolve({ bytes: new Uint8Array(buf), width, height }))
            .catch(() => resolve(null));
        }, 'image/png');
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = svgToDataUrl(svgString);
  });
}

export async function exportSvgToPngDownload(
  svgString: string,
  filenameBase: string,
  opts?: { targetWidthPx?: number; scale?: number; backgroundColor?: string }
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const dims = parseSvgAspectAndWidth(svgString, 960);
  const targetWidthPx = opts?.targetWidthPx ?? Math.max(840, dims.width);
  const res = await svgStringToPngBytes(svgString, targetWidthPx, {
    scale: opts?.scale ?? 2,
    backgroundColor: opts?.backgroundColor ?? '#FFFFFF',
  });
  if (!res) return false;
  const copy = new Uint8Array(res.bytes.byteLength);
  copy.set(res.bytes);
  const blob = new Blob([copy], { type: 'image/png' });
  const url = URL.createObjectURL(blob);
  const slug = (filenameBase || 'imagem')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'imagem'}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
