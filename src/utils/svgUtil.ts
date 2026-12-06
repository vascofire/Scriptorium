/** Utilitários SVG leves, sem dependências pesadas (o MathJax fica em mathSvg.ts). */
export function svgToDataUrl(svgString: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
}
