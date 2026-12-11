import {
  Math as DocxMath,
  MathFraction,
  MathIntegral,
  MathRadical,
  MathRoundBrackets,
  MathRun,
  MathSubScript,
  MathSubSuperScript,
  MathSum,
  MathSuperScript,
} from 'docx';
import { latexToMath, type MathComponent } from 'docx/math';

type FallbackMathNode =
  | MathRun
  | MathFraction
  | MathRadical
  | MathSum
  | MathIntegral
  | MathSuperScript
  | MathSubScript
  | MathSubSuperScript
  | MathRoundBrackets;

const LATEX_SYMBOL_MAP: Record<string, string> = {
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\epsilon': 'ε',
  '\\varepsilon': 'ε',
  '\\zeta': 'ζ',
  '\\eta': 'η',
  '\\theta': 'θ',
  '\\iota': 'ι',
  '\\kappa': 'κ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\xi': 'ξ',
  '\\pi': 'π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\varphi': 'φ',
  '\\chi': 'χ',
  '\\psi': 'ψ',
  '\\omega': 'ω',
  '\\Gamma': 'Γ',
  '\\Delta': 'Δ',
  '\\Theta': 'Θ',
  '\\Lambda': 'Λ',
  '\\Sigma': 'Σ',
  '\\Phi': 'Φ',
  '\\Psi': 'Ψ',
  '\\Omega': 'Ω',
  '\\pm': '±',
  '\\mp': '∓',
  '\\times': '×',
  '\\cdot': '·',
  '\\div': '÷',
  '\\leq': '≤',
  '\\le': '≤',
  '\\geq': '≥',
  '\\ge': '≥',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\propto': '∝',
  '\\infty': '∞',
  '\\partial': '∂',
  '\\nabla': '∇',
  '\\in': '∈',
  '\\notin': '∉',
  '\\subset': '⊂',
  '\\subseteq': '⊆',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\forall': '∀',
  '\\exists': '∃',
  '\\rightarrow': '→',
  '\\to': '→',
  '\\leftarrow': '←',
  '\\leftrightarrow': '↔',
  '\\Rightarrow': '⇒',
  '\\Leftrightarrow': '⇔',
  '\\cdots': '⋯',
  '\\ldots': '…',
};

function readBalancedGroup(src: string, idx: number): { content: string; nextIdx: number } | null {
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
      if (depth === 0) {
        return { content: src.slice(start, i), nextIdx: i + 1 };
      }
    }
    i++;
  }
  return null;
}

function readBracketGroup(src: string, idx: number): { content: string; nextIdx: number } | null {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (i >= src.length || src[i] !== '[') return null;
  const start = i + 1;
  i++;
  while (i < src.length && src[i] !== ']') i++;
  if (i >= src.length) return null;
  return { content: src.slice(start, i), nextIdx: i + 1 };
}

function parseMathAtomOrGroup(src: string, idx: number): { nodes: FallbackMathNode[]; nextIdx: number } {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (i >= src.length) return { nodes: [], nextIdx: i };

  if (src.startsWith('\\left(', i)) {
    const closeIdx = src.indexOf('\\right)', i + 6);
    if (closeIdx !== -1) {
      const inner = parseFallbackLatexNodes(src.slice(i + 6, closeIdx));
      return {
        nodes: [new MathRoundBrackets({ children: inner.length > 0 ? inner : [new MathRun('')] })],
        nextIdx: closeIdx + 7,
      };
    }
  }

  if (src.startsWith('\\frac', i)) {
    const num = readBalancedGroup(src, i + 5);
    const den = num ? readBalancedGroup(src, num.nextIdx) : null;
    if (num && den) {
      const nNodes = parseFallbackLatexNodes(num.content);
      const dNodes = parseFallbackLatexNodes(den.content);
      return {
        nodes: [
          new MathFraction({
            numerator: nNodes.length > 0 ? nNodes : [new MathRun(' ')],
            denominator: dNodes.length > 0 ? dNodes : [new MathRun(' ')],
          }),
        ],
        nextIdx: den.nextIdx,
      };
    }
  }

  if (src.startsWith('\\sqrt', i)) {
    let cursor = i + 5;
    const degGroup = readBracketGroup(src, cursor);
    if (degGroup) cursor = degGroup.nextIdx;
    const radGroup = readBalancedGroup(src, cursor);
    if (radGroup) {
      const radNodes = parseFallbackLatexNodes(radGroup.content);
      const degNodes = degGroup ? parseFallbackLatexNodes(degGroup.content) : undefined;
      return {
        nodes: [
          new MathRadical({
            ...(degNodes && degNodes.length > 0 ? { degree: degNodes } : {}),
            children: radNodes.length > 0 ? radNodes : [new MathRun(' ')],
          }),
        ],
        nextIdx: radGroup.nextIdx,
      };
    }
  }

  if (src.startsWith('\\sum', i) || src.startsWith('\\int', i)) {
    const isSum = src.startsWith('\\sum', i);
    let cursor = i + 4;
    let subNodes: FallbackMathNode[] | undefined;
    let supNodes: FallbackMathNode[] | undefined;
    for (let pass = 0; pass < 2; pass++) {
      while (cursor < src.length && /\s/.test(src[cursor])) cursor++;
      if (src[cursor] === '_') {
        const g = readBalancedGroup(src, cursor + 1);
        if (g) {
          subNodes = parseFallbackLatexNodes(g.content);
          cursor = g.nextIdx;
        }
      } else if (src[cursor] === '^') {
        const g = readBalancedGroup(src, cursor + 1);
        if (g) {
          supNodes = parseFallbackLatexNodes(g.content);
          cursor = g.nextIdx;
        }
      }
    }
    const rest = parseFallbackLatexNodes(src.slice(cursor));
    const body = rest.length > 0 ? rest : [new MathRun(' ')];
    return {
      nodes: [
        isSum
          ? new MathSum({
              ...(subNodes ? { subScript: subNodes } : {}),
              ...(supNodes ? { superScript: supNodes } : {}),
              children: body,
            })
          : new MathIntegral({
              ...(subNodes ? { subScript: subNodes } : {}),
              ...(supNodes ? { superScript: supNodes } : {}),
              children: body,
            }),
      ],
      nextIdx: src.length,
    };
  }

  const textCmd = /^\\(?:text|mathrm|mathbf|operatorname)\b/.exec(src.slice(i));
  if (textCmd) {
    const g = readBalancedGroup(src, i + textCmd[0].length);
    if (g) return { nodes: [new MathRun(g.content)], nextIdx: g.nextIdx };
  }

  const accentCmd = /^\\(bar|hat|tilde)\b/.exec(src.slice(i));
  if (accentCmd) {
    const g = readBalancedGroup(src, i + accentCmd[0].length);
    if (g) {
      const comb = accentCmd[1] === 'bar' ? '\u0304' : accentCmd[1] === 'hat' ? '\u0302' : '\u0303';
      return { nodes: [new MathRun(`${g.content.trim()}${comb}`)], nextIdx: g.nextIdx };
    }
  }

  if (src[i] === '{') {
    const g = readBalancedGroup(src, i);
    if (g) return { nodes: parseFallbackLatexNodes(g.content), nextIdx: g.nextIdx };
  }

  if (src[i] === '\\') {
    const m = /^(\\[A-Za-z]+|\\.)/.exec(src.slice(i));
    if (m) {
      const cmd = m[1];
      const mapped = LATEX_SYMBOL_MAP[cmd] ?? cmd.replace(/^\\/, '');
      return { nodes: [new MathRun(mapped)], nextIdx: i + cmd.length };
    }
  }

  const plainM = /^[^\\{}_^\s]+/.exec(src.slice(i));
  if (plainM) return { nodes: [new MathRun(plainM[0])], nextIdx: i + plainM[0].length };

  return { nodes: [new MathRun(src[i])], nextIdx: i + 1 };
}

function parseFallbackLatexNodes(src: string): FallbackMathNode[] {
  const out: FallbackMathNode[] = [];
  let i = 0;
  while (i < src.length) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (i >= src.length) break;

    const atom = parseMathAtomOrGroup(src, i);
    i = atom.nextIdx;
    let base = atom.nodes;

    let subNodes: FallbackMathNode[] | undefined;
    let supNodes: FallbackMathNode[] | undefined;

    while (i < src.length) {
      let peek = i;
      while (peek < src.length && /\s/.test(src[peek])) peek++;
      if (src[peek] === '_' && !subNodes) {
        const g = readBalancedGroup(src, peek + 1);
        if (g) {
          subNodes = parseFallbackLatexNodes(g.content);
          i = g.nextIdx;
          continue;
        }
      }
      if (src[peek] === '^' && !supNodes) {
        const g = readBalancedGroup(src, peek + 1);
        if (g) {
          supNodes = parseFallbackLatexNodes(g.content);
          i = g.nextIdx;
          continue;
        }
      }
      break;
    }

    if (base.length > 0 && subNodes && supNodes) {
      base = [new MathSubSuperScript({ children: base, subScript: subNodes, superScript: supNodes })];
    } else if (base.length > 0 && supNodes) {
      base = [new MathSuperScript({ children: base, superScript: supNodes })];
    } else if (base.length > 0 && subNodes) {
      base = [new MathSubScript({ children: base, subScript: subNodes })];
    }

    out.push(...base);
  }
  return out;
}

export interface OmmlCheckResult {
  supported: boolean;
  mode: 'native-omml' | 'fallback-omml' | 'png-fallback';
  reason?: string;
}

function normalizeLatexForOmml(raw: string): string {
  return (raw || '')
    .replace(/(^|[^\\])((?:\\\\)*)\\(?:qquad|quad|[,;: ])/g, '$1$2 ')
    .trim();
}

export function checkLatexOmmlSupport(latex: string): OmmlCheckResult {
  const clean = normalizeLatexForOmml(latex);
  if (!clean) return { supported: false, mode: 'png-fallback', reason: 'Expressão vazia' };
  try {
    const components = latexToMath(clean);
    if (components.length > 0) {
      return { supported: true, mode: 'native-omml' };
    }
  } catch (err) {
    if (!/\\begin\{|\\end\{|\\cases|\\matrix/.test(clean)) {
      try {
        const fallback = parseFallbackLatexNodes(clean);
        if (fallback.length > 0) {
          return {
            supported: true,
            mode: 'fallback-omml',
            reason: err instanceof Error ? err.message : undefined,
          };
        }
      } catch {
        // fall through to PNG fallback
      }
    }
    return {
      supported: false,
      mode: 'png-fallback',
      reason: err instanceof Error ? err.message : 'Macro fora do subconjunto OMML',
    };
  }
  return { supported: false, mode: 'png-fallback' };
}

/**
 * Converte uma fórmula LaTeX num objeto Math nativo OMML (<m:oMath>) para Microsoft Word / LibreOffice.
 * Usa o parser completo `latexToMath` de `docx/math` (suporta frações, raízes, somatórios,
 * integrais, matrizes, sistemas `cases`, limites, acentos e alinhamentos) e recorre ao parser
 * simplificado caso alguma macro isolada não seja reconhecida.
 */
export function buildDocxMathFromLatex(latex: string): DocxMath | null {
  const clean = normalizeLatexForOmml(latex);
  if (!clean) return null;

  try {
    const components: readonly MathComponent[] = latexToMath(clean);
    if (components.length > 0) {
      return new DocxMath({ children: [...components] });
    }
  } catch {
    // fallback para expressões simples caso uma macro pontual falhe
  }

  if (/\\begin\{|\\end\{|\\\\|\\cases|\\matrix/.test(clean)) {
    return null;
  }

  try {
    const children = parseFallbackLatexNodes(clean);
    if (children.length === 0) return null;
    return new DocxMath({ children });
  } catch {
    return null;
  }
}
