import type { EquationFractionSize } from '../types/editor';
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

export { svgToDataUrl };

export async function svgStringToPngBytes(
  svgString: string,
  targetWidthPx = 640
): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;

  // Extract aspect ratio from viewBox or width/height ex attributes
  let aspect = 0.45;
  const vb = /viewBox=["']([^"']+)["']/.exec(svgString);
  if (vb) {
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

  const width = Math.max(120, Math.round(targetWidthPx));
  const height = Math.max(48, Math.round(width * aspect));

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width * 2;
        canvas.height = height * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.scale(2, 2);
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
