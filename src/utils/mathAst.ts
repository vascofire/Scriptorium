export type NaryOpKind =
  | 'sum'
  | 'prod'
  | 'coprod'
  | 'int'
  | 'iint'
  | 'iiint'
  | 'oint'
  | 'oiint'
  | 'bigcup'
  | 'bigcap'
  | 'bigvee'
  | 'bigwedge'
  | 'bigoplus'
  | 'bigotimes';
export type AccentKind =
  | 'bar'
  | 'hat'
  | 'vec'
  | 'overrightarrow'
  | 'tilde'
  | 'dot'
  | 'ddot'
  | 'overline'
  | 'underline'
  | 'overbrace'
  | 'underbrace'
  | 'mathbf'
  | 'mathcal';
export type MatrixEnvKind =
  | 'pmatrix'
  | 'bmatrix'
  | 'vmatrix'
  | 'Bmatrix'
  | 'matrix'
  | 'cases'
  | 'aligned';
export type DelimPairKind =
  | 'paren'
  | 'bracket'
  | 'brace'
  | 'abs'
  | 'norm'
  | 'angle'
  | 'floor'
  | 'ceil'
  | 'eval';

export interface SlotPathSegment {
  nodeId: string;
  slot: string;
}

export interface AstCursor {
  path: SlotPathSegment[];
  offset: number;
}

export interface AstSelection {
  path: SlotPathSegment[];
  start: number;
  end: number;
}

export type MathSpaceKind = 'space' | 'thin' | 'med' | 'quad' | 'qquad';

export type MathNode =
  | { id: string; type: 'char'; value: string }
  | { id: string; type: 'space'; kind: MathSpaceKind }
  | { id: string; type: 'symbol'; display: string; latex: string }
  | { id: string; type: 'func'; name: string }
  | { id: string; type: 'frac'; num: MathRow; den: MathRow; binom?: boolean }
  | { id: string; type: 'sqrt'; hasIndex: boolean; index: MathRow; body: MathRow }
  | { id: string; type: 'script'; base: MathRow; sub?: MathRow; sup?: MathRow }
  | { id: string; type: 'nary'; op: NaryOpKind; lower?: MathRow; upper?: MathRow }
  | { id: string; type: 'limit'; sub: MathRow }
  | { id: string; type: 'accent'; kind: AccentKind; body: MathRow }
  | { id: string; type: 'delim'; left: string; right: string; body: MathRow }
  | { id: string; type: 'matrix'; env: MatrixEnvKind; rows: MathRow[][] }
  | { id: string; type: 'text'; body: MathRow }
  | { id: string; type: 'raw'; latex: string };

export type MathRow = MathNode[];

let _uidCounter = 1;
export function nextMathId(prefix = 'm'): string {
  _uidCounter += 1;
  return `${prefix}${_uidCounter.toString(36)}`;
}

export interface SymbolDef {
  display: string;
  latex: string;
  title: string;
  titleEn?: string;
  category: 'basic' | 'greek' | 'relations' | 'sets' | 'stats';
  keywords?: string;
}

export const MATH_SYMBOLS: SymbolDef[] = [
  // Basic / Operators
  { display: '+', latex: '+', title: 'Mais', titleEn: 'Plus', category: 'basic', keywords: 'soma adicao mais' },
  { display: '−', latex: '-', title: 'Menos', titleEn: 'Minus', category: 'basic', keywords: 'subtracao menos' },
  { display: '±', latex: '\\pm', title: 'Mais ou menos', titleEn: 'Plus or minus', category: 'basic', keywords: 'erro tolerancia' },
  { display: '∓', latex: '\\mp', title: 'Menos ou mais', titleEn: 'Minus or plus', category: 'basic' },
  { display: '×', latex: '\\times', title: 'Multiplicação', titleEn: 'Multiplication', category: 'basic', keywords: 'vezes produto cartesiano' },
  { display: '÷', latex: '\\div', title: 'Divisão', titleEn: 'Division', category: 'basic', keywords: 'dividir' },
  { display: '·', latex: '\\cdot', title: 'Produto escalar', titleEn: 'Dot product', category: 'basic', keywords: 'ponto multiplicacao' },
  { display: '∘', latex: '\\circ', title: 'Composição de funções', titleEn: 'Function composition', category: 'basic', keywords: 'composta circulo' },
  { display: '∗', latex: '\\ast', title: 'Convolução / Asterisco', titleEn: 'Convolution / Asterisk', category: 'basic' },
  { display: '∞', latex: '\\infty', title: 'Infinito', titleEn: 'Infinity', category: 'basic', keywords: 'limite infinito' },
  { display: '∂', latex: '\\partial', title: 'Derivada parcial', titleEn: 'Partial derivative', category: 'basic', keywords: 'parcial derivada' },
  { display: '∇', latex: '\\nabla', title: 'Nabla / Gradiente', titleEn: 'Nabla / Gradient', category: 'basic', keywords: 'gradiente divergente rotacional' },
  { display: '°', latex: '^{\\circ}', title: 'Graus', titleEn: 'Degrees', category: 'basic', keywords: 'angulo temperatura' },
  { display: '⋯', latex: '\\cdots', title: 'Reticências centradas', titleEn: 'Centered ellipsis', category: 'basic', keywords: 'pontos' },
  { display: '…', latex: '\\ldots', title: 'Reticências na base', titleEn: 'Baseline ellipsis', category: 'basic', keywords: 'pontos' },
  { display: '⋮', latex: '\\vdots', title: 'Reticências verticais', titleEn: 'Vertical ellipsis', category: 'basic', keywords: 'matriz pontos' },
  { display: '⋱', latex: '\\ddots', title: 'Reticências diagonais', titleEn: 'Diagonal ellipsis', category: 'basic', keywords: 'matriz pontos' },

  // Relations & Arrows
  { display: '=', latex: '=', title: 'Igual', titleEn: 'Equals', category: 'relations', keywords: 'igualdade' },
  { display: '≠', latex: '\\neq', title: 'Diferente', titleEn: 'Not equal', category: 'relations', keywords: 'nao igual diferente' },
  { display: '<', latex: '<', title: 'Menor que', titleEn: 'Less than', category: 'relations' },
  { display: '>', latex: '>', title: 'Maior que', titleEn: 'Greater than', category: 'relations' },
  { display: '≤', latex: '\\leq', title: 'Menor ou igual', titleEn: 'Less than or equal', category: 'relations' },
  { display: '≥', latex: '\\geq', title: 'Maior ou igual', titleEn: 'Greater than or equal', category: 'relations' },
  { display: '≪', latex: '\\ll', title: 'Muito menor que', titleEn: 'Much less than', category: 'relations' },
  { display: '≫', latex: '\\gg', title: 'Muito maior que', titleEn: 'Much greater than', category: 'relations' },
  { display: '≈', latex: '\\approx', title: 'Aproximadamente igual', titleEn: 'Approximately equal', category: 'relations', keywords: 'aproximacao' },
  { display: '≡', latex: '\\equiv', title: 'Equivalente / Idêntico', titleEn: 'Equivalent / Identical', category: 'relations', keywords: 'congruente identico' },
  { display: '≢', latex: '\\not\\equiv', title: 'Não equivalente', titleEn: 'Not equivalent', category: 'relations' },
  { display: '∼', latex: '\\sim', title: 'Distribui-se como / Similar', titleEn: 'Distributed as / Similar', category: 'relations', keywords: 'distribuicao semelhante' },
  { display: '≃', latex: '\\simeq', title: 'Assintoticamente igual', titleEn: 'Asymptotically equal', category: 'relations' },
  { display: '≅', latex: '\\cong', title: 'Congruente / Isomorfo', titleEn: 'Congruent / Isomorphic', category: 'relations' },
  { display: '∝', latex: '\\propto', title: 'Proporcional a', titleEn: 'Proportional to', category: 'relations' },
  { display: '→', latex: '\\to', title: 'Seta / converge para', titleEn: 'Arrow / converges to', category: 'relations', keywords: 'limite tende para seta' },
  { display: '←', latex: '\\leftarrow', title: 'Seta esquerda', titleEn: 'Left arrow', category: 'relations' },
  { display: '↔', latex: '\\leftrightarrow', title: 'Equivalência direcional', titleEn: 'Left-right arrow', category: 'relations' },
  { display: '⇒', latex: '\\Rightarrow', title: 'Implica', titleEn: 'Implies', category: 'relations', keywords: 'implicacao se entao' },
  { display: '⇐', latex: '\\Leftarrow', title: 'Implicado por', titleEn: 'Implied by', category: 'relations' },
  { display: '⇔', latex: '\\Leftrightarrow', title: 'Se e só se', titleEn: 'If and only if', category: 'relations', keywords: 'biimplicacao equivalencia' },
  { display: '↦', latex: '\\mapsto', title: 'Mapeia para', titleEn: 'Maps to', category: 'relations', keywords: 'funcao aplica' },
  { display: '⟶', latex: '\\longrightarrow', title: 'Seta longa direita', titleEn: 'Long right arrow', category: 'relations' },

  // Greek lowercase & uppercase
  { display: 'α', latex: '\\alpha', title: 'Alfa (alpha)', titleEn: 'Alpha', category: 'greek' },
  { display: 'β', latex: '\\beta', title: 'Beta (beta)', titleEn: 'Beta', category: 'greek' },
  { display: 'γ', latex: '\\gamma', title: 'Gama (gamma)', titleEn: 'Gamma', category: 'greek' },
  { display: 'δ', latex: '\\delta', title: 'Delta minúscula (delta)', titleEn: 'Lowercase delta', category: 'greek' },
  { display: 'ε', latex: '\\varepsilon', title: 'Épsilon (varepsilon)', titleEn: 'Epsilon (varepsilon)', category: 'greek' },
  { display: 'ζ', latex: '\\zeta', title: 'Zeta (zeta)', titleEn: 'Zeta', category: 'greek' },
  { display: 'η', latex: '\\eta', title: 'Eta (eta)', titleEn: 'Eta', category: 'greek' },
  { display: 'θ', latex: '\\theta', title: 'Teta (theta)', titleEn: 'Theta', category: 'greek' },
  { display: 'ϑ', latex: '\\vartheta', title: 'Teta variante (vartheta)', titleEn: 'Variant theta (vartheta)', category: 'greek' },
  { display: 'ι', latex: '\\iota', title: 'Iota (iota)', titleEn: 'Iota', category: 'greek' },
  { display: 'κ', latex: '\\kappa', title: 'Kapa (kappa)', titleEn: 'Kappa', category: 'greek' },
  { display: 'λ', latex: '\\lambda', title: 'Lambda (lambda)', titleEn: 'Lambda', category: 'greek' },
  { display: 'μ', latex: '\\mu', title: 'Mu / Média (mu)', titleEn: 'Mu / Mean', category: 'greek', keywords: 'media populacional' },
  { display: 'ν', latex: '\\nu', title: 'Nu (nu)', titleEn: 'Nu', category: 'greek' },
  { display: 'ξ', latex: '\\xi', title: 'Xi (xi)', titleEn: 'Xi', category: 'greek' },
  { display: 'π', latex: '\\pi', title: 'Pi (pi)', titleEn: 'Pi', category: 'greek' },
  { display: 'ρ', latex: '\\rho', title: 'Ró / Correlação (rho)', titleEn: 'Rho / Correlation', category: 'greek', keywords: 'correlacao densidade' },
  { display: 'σ', latex: '\\sigma', title: 'Sigma / Desvio padrão (sigma)', titleEn: 'Sigma / Standard deviation', category: 'greek', keywords: 'desvio padrao' },
  { display: 'τ', latex: '\\tau', title: 'Tau (tau)', titleEn: 'Tau', category: 'greek' },
  { display: 'υ', latex: '\\upsilon', title: 'Ípsilon (upsilon)', titleEn: 'Upsilon', category: 'greek' },
  { display: 'φ', latex: '\\phi', title: 'Fi (phi)', titleEn: 'Phi', category: 'greek' },
  { display: 'ϕ', latex: '\\varphi', title: 'Fi variante (varphi)', titleEn: 'Variant phi (varphi)', category: 'greek' },
  { display: 'χ', latex: '\\chi', title: 'Qui (chi)', titleEn: 'Chi', category: 'greek', keywords: 'qui-quadrado' },
  { display: 'ψ', latex: '\\psi', title: 'Psi (psi)', titleEn: 'Psi', category: 'greek' },
  { display: 'ω', latex: '\\omega', title: 'Ómega (omega)', titleEn: 'Omega', category: 'greek' },
  { display: 'Γ', latex: '\\Gamma', title: 'Gama maiúscula (Gamma)', titleEn: 'Uppercase Gamma', category: 'greek' },
  { display: 'Δ', latex: '\\Delta', title: 'Delta maiúscula / Variação (Delta)', titleEn: 'Uppercase Delta / Change', category: 'greek', keywords: 'variacao diferenca' },
  { display: 'Θ', latex: '\\Theta', title: 'Teta maiúscula (Theta)', titleEn: 'Uppercase Theta', category: 'greek' },
  { display: 'Λ', latex: '\\Lambda', title: 'Lambda maiúscula (Lambda)', titleEn: 'Uppercase Lambda', category: 'greek' },
  { display: 'Ξ', latex: '\\Xi', title: 'Xi maiúscula (Xi)', titleEn: 'Uppercase Xi', category: 'greek' },
  { display: 'Π', latex: '\\Pi', title: 'Pi maiúscula (Pi)', titleEn: 'Uppercase Pi', category: 'greek' },
  { display: 'Σ', latex: '\\Sigma', title: 'Sigma maiúscula (Sigma)', titleEn: 'Uppercase Sigma', category: 'greek' },
  { display: 'Φ', latex: '\\Phi', title: 'Fi maiúscula (Phi)', titleEn: 'Uppercase Phi', category: 'greek' },
  { display: 'Ψ', latex: '\\Psi', title: 'Psi maiúscula (Psi)', titleEn: 'Uppercase Psi', category: 'greek' },
  { display: 'Ω', latex: '\\Omega', title: 'Ómega maiúscula (Omega)', titleEn: 'Uppercase Omega', category: 'greek' },

  // Sets & Logic
  { display: '∈', latex: '\\in', title: 'Pertence a', titleEn: 'Element of', category: 'sets', keywords: 'elemento conjunto' },
  { display: '∉', latex: '\\notin', title: 'Não pertence a', titleEn: 'Not an element of', category: 'sets' },
  { display: '⊂', latex: '\\subset', title: 'Subconjunto próprio', titleEn: 'Proper subset', category: 'sets' },
  { display: '⊆', latex: '\\subseteq', title: 'Subconjunto ou igual', titleEn: 'Subset or equal', category: 'sets' },
  { display: '⊃', latex: '\\supset', title: 'Superconjunto próprio', titleEn: 'Proper superset', category: 'sets' },
  { display: '⊇', latex: '\\supseteq', title: 'Superconjunto ou igual', titleEn: 'Superset or equal', category: 'sets' },
  { display: '∪', latex: '\\cup', title: 'União', titleEn: 'Union', category: 'sets' },
  { display: '∩', latex: '\\cap', title: 'Interseção', titleEn: 'Intersection', category: 'sets' },
  { display: '∖', latex: '\\setminus', title: 'Diferença de conjuntos', titleEn: 'Set difference', category: 'sets' },
  { display: '∅', latex: '\\emptyset', title: 'Conjunto vazio', titleEn: 'Empty set', category: 'sets', keywords: 'nulo vazio' },
  { display: '∀', latex: '\\forall', title: 'Para todo (quantificador universal)', titleEn: 'For all (universal quantifier)', category: 'sets', keywords: 'qualquer todo' },
  { display: '∃', latex: '\\exists', title: 'Existe (quantificador existencial)', titleEn: 'There exists (existential quantifier)', category: 'sets' },
  { display: '∄', latex: '\\nexists', title: 'Não existe', titleEn: 'Does not exist', category: 'sets' },
  { display: '¬', latex: '\\neg', title: 'Negação lógica', titleEn: 'Logical negation', category: 'sets' },
  { display: '∧', latex: '\\land', title: 'Conjunção (E lógico)', titleEn: 'Logical AND (conjunction)', category: 'sets' },
  { display: '∨', latex: '\\lor', title: 'Disjunção (OU lógico)', titleEn: 'Logical OR (disjunction)', category: 'sets' },
  { display: '∴', latex: '\\therefore', title: 'Portanto', titleEn: 'Therefore', category: 'sets', keywords: 'conclusao logo' },
  { display: '∵', latex: '\\because', title: 'Porque / Uma vez que', titleEn: 'Because', category: 'sets' },
  { display: '⊢', latex: '\\vdash', title: 'Deduz / Prova', titleEn: 'Proves / Turnstile', category: 'sets' },
  { display: '⊨', latex: '\\models', title: 'Satisfaz / Implica semanticamente', titleEn: 'Models / Entails', category: 'sets' },
  { display: 'ℝ', latex: '\\mathbb{R}', title: 'Números Reais', titleEn: 'Real numbers', category: 'sets', keywords: 'conjunto reais' },
  { display: 'ℕ', latex: '\\mathbb{N}', title: 'Números Naturais', titleEn: 'Natural numbers', category: 'sets', keywords: 'conjunto naturais' },
  { display: 'ℤ', latex: '\\mathbb{Z}', title: 'Números Inteiros', titleEn: 'Integers', category: 'sets', keywords: 'conjunto inteiros' },
  { display: 'ℚ', latex: '\\mathbb{Q}', title: 'Números Racionais', titleEn: 'Rational numbers', category: 'sets', keywords: 'conjunto racionais' },
  { display: 'ℂ', latex: '\\mathbb{C}', title: 'Números Complexos', titleEn: 'Complex numbers', category: 'sets', keywords: 'conjunto complexos' },
  { display: 'ℙ', latex: '\\mathbb{P}', title: 'Probabilidade / Primos', titleEn: 'Probability / Primes', category: 'sets', keywords: 'probabilidade' },
  { display: '𝔼', latex: '\\mathbb{E}', title: 'Valor Esperado / Esperança', titleEn: 'Expected value', category: 'sets', keywords: 'esperanca media' },

  // Physics, Geometry & Stats extras
  { display: 'ℏ', latex: '\\hbar', title: 'Constante de Planck reduzida', titleEn: 'Reduced Planck constant', category: 'stats' },
  { display: 'ℓ', latex: '\\ell', title: 'Ele cursivo', titleEn: 'Script ell', category: 'stats' },
  { display: '′', latex: "'", title: 'Linha / Derivada', titleEn: 'Prime / Derivative', category: 'stats' },
  { display: '⊥', latex: '\\perp', title: 'Perpendicular / Ortogonal', titleEn: 'Perpendicular / Orthogonal', category: 'stats', keywords: 'independente ortogonal' },
  { display: '∥', latex: '\\parallel', title: 'Paralelo', titleEn: 'Parallel', category: 'stats' },
  { display: '∠', latex: '\\angle', title: 'Ângulo', titleEn: 'Angle', category: 'stats' },
  { display: '△', latex: '\\triangle', title: 'Triângulo / Laplaciano', titleEn: 'Triangle / Laplacian', category: 'stats' },
  { display: '⊗', latex: '\\otimes', title: 'Produto tensorial', titleEn: 'Tensor product', category: 'stats' },
  { display: '⊕', latex: '\\oplus', title: 'Soma direta', titleEn: 'Direct sum', category: 'stats' },
  { display: '⟨', latex: '\\langle', title: 'Bra esquerdo', titleEn: 'Left angle bracket', category: 'stats' },
  { display: '⟩', latex: '\\rangle', title: 'Ket direito', titleEn: 'Right angle bracket', category: 'stats' },
  { display: '†', latex: '\\dagger', title: 'Adjunto / Hermitiano', titleEn: 'Dagger / Adjoint', category: 'stats' },
  { display: 'ℜ', latex: '\\Re', title: 'Parte real', titleEn: 'Real part', category: 'stats' },
  { display: 'ℑ', latex: '\\Im', title: 'Parte imaginária', titleEn: 'Imaginary part', category: 'stats' },
];

const LATEX_TO_SYMBOL = new Map<string, SymbolDef>();
for (const sym of MATH_SYMBOLS) {
  LATEX_TO_SYMBOL.set(sym.latex, sym);
}
// Extra aliases that map smoothly to existing symbols
const SYMBOL_ALIASES: Record<string, SymbolDef> = {
  '\\le': LATEX_TO_SYMBOL.get('\\leq')!,
  '\\ge': LATEX_TO_SYMBOL.get('\\geq')!,
  '\\ne': LATEX_TO_SYMBOL.get('\\neq')!,
  '\\rightarrow': LATEX_TO_SYMBOL.get('\\to')!,
  '\\epsilon': { display: 'ϵ', latex: '\\epsilon', title: 'Épsilon', category: 'greek' },
  '\\Upsilon': { display: 'Υ', latex: '\\Upsilon', title: 'Ípsilon maiúscula', category: 'greek' },
  '\\star': { display: '⋆', latex: '\\star', title: 'Estrela', category: 'basic' },
  '\\bullet': { display: '•', latex: '\\bullet', title: 'Ponto cheio', category: 'basic' },
  '\\aleph': { display: 'ℵ', latex: '\\aleph', title: 'Alef', category: 'sets' },
  '\\top': { display: '⊤', latex: '\\top', title: 'Transposta / Verdadeiro', category: 'stats' },
};

export function findSymbolByCommand(cmdWithSlash: string): SymbolDef | null {
  return LATEX_TO_SYMBOL.get(cmdWithSlash) || SYMBOL_ALIASES[cmdWithSlash] || null;
}

export const KNOWN_FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'ln',
  'log',
  'exp',
  'max',
  'min',
  'sup',
  'inf',
  'argmax',
  'argmin',
  'det',
  'dim',
  'arg',
  'gcd',
  'deg',
  'Pr',
]);

export const NARY_SYMBOLS: Record<NaryOpKind, string> = {
  sum: '∑',
  prod: '∏',
  coprod: '∐',
  int: '∫',
  iint: '∬',
  iiint: '∭',
  oint: '∮',
  oiint: '∯',
  bigcup: '⋃',
  bigcap: '⋂',
  bigvee: '⋁',
  bigwedge: '⋀',
  bigoplus: '⨁',
  bigotimes: '⨂',
};

export function makeChars(text: string): MathRow {
  const nodes: MathRow = [];
  for (const ch of text) {
    if (ch === ' ') continue;
    if (ch === '-') {
      nodes.push({ id: nextMathId('c'), type: 'char', value: '-' });
    } else {
      nodes.push({ id: nextMathId('c'), type: 'char', value: ch });
    }
  }
  return nodes;
}

export function cloneAstRow(row: MathRow): MathRow {
  return row.map(cloneAstNode);
}

export function cloneAstNode(node: MathNode): MathNode {
  switch (node.type) {
    case 'char':
    case 'space':
    case 'symbol':
    case 'func':
    case 'raw':
      return { ...node, id: nextMathId(node.type[0]) };
    case 'frac':
      return {
        ...node,
        id: nextMathId('f'),
        num: cloneAstRow(node.num),
        den: cloneAstRow(node.den),
      };
    case 'sqrt':
      return {
        ...node,
        id: nextMathId('r'),
        index: cloneAstRow(node.index),
        body: cloneAstRow(node.body),
      };
    case 'script':
      return {
        ...node,
        id: nextMathId('s'),
        base: cloneAstRow(node.base),
        sub: node.sub ? cloneAstRow(node.sub) : undefined,
        sup: node.sup ? cloneAstRow(node.sup) : undefined,
      };
    case 'nary':
      return {
        ...node,
        id: nextMathId('n'),
        lower: node.lower ? cloneAstRow(node.lower) : undefined,
        upper: node.upper ? cloneAstRow(node.upper) : undefined,
      };
    case 'limit':
      return {
        ...node,
        id: nextMathId('l'),
        sub: cloneAstRow(node.sub),
      };
    case 'accent':
      return {
        ...node,
        id: nextMathId('a'),
        body: cloneAstRow(node.body),
      };
    case 'delim':
      return {
        ...node,
        id: nextMathId('d'),
        body: cloneAstRow(node.body),
      };
    case 'matrix':
      return {
        ...node,
        id: nextMathId('m'),
        rows: node.rows.map((r) => r.map(cloneAstRow)),
      };
    case 'text':
      return {
        ...node,
        id: nextMathId('t'),
        body: cloneAstRow(node.body),
      };
  }
}

/* ============================================================================
 * 1. SERIALIZER: MathRow AST -> Standard LaTeX
 * ========================================================================== */

function isOperatorOrRelation(node: MathNode): boolean {
  if (node.type === 'char') {
    return ['+', '-', '=', '<', '>', ',', ';', ':'].includes(node.value);
  }
  if (node.type === 'symbol') {
    return ['\\pm', '\\mp', '\\times', '\\div', '\\cdot', '\\neq', '\\leq', '\\geq', '\\approx', '\\equiv', '\\propto', '\\to', '\\leftarrow', '\\leftrightarrow', '\\Rightarrow', '\\Leftrightarrow', '\\mapsto', '\\in', '\\notin', '\\subset', '\\subseteq', '\\cup', '\\cap', '\\land', '\\lor'].includes(node.latex);
  }
  return false;
}

export function serializeAstToLatex(row: MathRow): string {
  const isUnarySign = (idx: number): boolean => {
    const cur = row[idx];
    if (!cur || cur.type !== 'char' || (cur.value !== '-' && cur.value !== '+')) return false;
    if (idx === 0) return true;
    const prevNode = row[idx - 1];
    return (
      isOperatorOrRelation(prevNode) ||
      (prevNode.type === 'char' && ['(', '[', '{'].includes(prevNode.value))
    );
  };

  const parts: string[] = [];
  for (let i = 0; i < row.length; i++) {
    const node = row[i];
    const part = serializeNodeToLatex(node);
    const prev = i > 0 ? row[i - 1] : null;

    // Ensure clean spacing between TeX commands and following identifiers/numbers
    if (parts.length > 0) {
      const prevStr = parts[parts.length - 1];
      const endsWithCommand = /\\[A-Za-z]+$/.test(prevStr);
      const startsWithWord = /^[A-Za-z0-9]/.test(part);
      if (endsWithCommand && startsWithWord) {
        parts.push(' ');
      } else if (
        prev &&
        (prev.type === 'nary' || prev.type === 'limit' || prev.type === 'func') &&
        part &&
        !part.startsWith('_') &&
        !part.startsWith('^')
      ) {
        parts.push(' ');
      } else if (
        prev &&
        isOperatorOrRelation(prev) &&
        !isUnarySign(i - 1) &&
        !prevStr.endsWith(' ')
      ) {
        parts.push(' ');
      } else if (
        isOperatorOrRelation(node) &&
        !prevStr.endsWith(' ') &&
        prev?.type !== 'space'
      ) {
        parts.push(' ');
      }
    }
    parts.push(part);
  }
  const joined = parts.join('').replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+/, '');
  return joined.replace(/([ \t]+)$/, (_m, _ws, offset: number) => {
    let bs = 0;
    for (let k = offset - 1; k >= 0 && joined[k] === '\\'; k--) bs++;
    return bs % 2 === 1 ? ' ' : '';
  });
}

function serializeNodeToLatex(node: MathNode): string {
  switch (node.type) {
    case 'char':
      return node.value;
    case 'space':
      switch (node.kind) {
        case 'thin':
          return '\\,';
        case 'med':
          return '\\;';
        case 'quad':
          return '\\quad';
        case 'qquad':
          return '\\qquad';
        default:
          return '\\ ';
      }
    case 'symbol':
      return node.latex;
    case 'func':
      return `\\${node.name}`;
    case 'frac': {
      const num = serializeAstToLatex(node.num) || '\\square';
      const den = serializeAstToLatex(node.den) || '\\square';
      return node.binom ? `\\binom{${num}}{${den}}` : `\\frac{${num}}{${den}}`;
    }
    case 'sqrt': {
      const body = serializeAstToLatex(node.body) || '\\square';
      if (node.hasIndex) {
        const idx = serializeAstToLatex(node.index) || 'n';
        return `\\sqrt[${idx}]{${body}}`;
      }
      return `\\sqrt{${body}}`;
    }
    case 'script': {
      const baseStr = serializeAstToLatex(node.base) || '\\square';
      const safeBase =
        node.base.length > 1 &&
        !baseStr.startsWith('{') &&
        !baseStr.startsWith('\\left')
          ? `{${baseStr}}`
          : baseStr;
      const subStr =
        node.sub !== undefined ? `_{${serializeAstToLatex(node.sub) || '\\square'}}` : '';
      const supStr =
        node.sup !== undefined ? `^{${serializeAstToLatex(node.sup) || '\\square'}}` : '';
      return `${safeBase}${subStr}${supStr}`;
    }
    case 'nary': {
      const low = node.lower !== undefined ? `_{${serializeAstToLatex(node.lower) || '\\square'}}` : '';
      const up = node.upper !== undefined ? `^{${serializeAstToLatex(node.upper) || '\\square'}}` : '';
      return `\\${node.op}${low}${up}`;
    }
    case 'limit': {
      const sub = serializeAstToLatex(node.sub) || 'x \\to \\infty';
      return `\\lim_{${sub}}`;
    }
    case 'accent': {
      const body = serializeAstToLatex(node.body) || 'x';
      return `\\${node.kind}{${body}}`;
    }
    case 'delim': {
      const l = mapDelimToLatex(node.left, 'left');
      const r = mapDelimToLatex(node.right, 'right');
      const body = serializeAstToLatex(node.body) || '\\square';
      return `\\left${l} ${body} \\right${r}`;
    }
    case 'matrix': {
      const rowStrs = node.rows.map((r) =>
        r
          .map((cell) =>
            serializeAstToLatex(cell) ||
            (node.env === 'cases' || node.env === 'aligned' ? '' : '\\square')
          )
          .join(' & ')
      );
      return `\\begin{${node.env}} ${rowStrs.join(' \\\\ ')} \\end{${node.env}}`;
    }
    case 'text': {
      const txt = node.body
        .map((n) => (n.type === 'char' ? n.value : n.type === 'symbol' ? n.display : serializeNodeToLatex(n)))
        .join('');
      return `\\text{${txt || 'texto'}}`;
    }
    case 'raw':
      return node.latex;
  }
}

function mapDelimToLatex(delim: string, side: 'left' | 'right'): string {
  if (!delim) return '.';
  if (delim === '{') return '\\{';
  if (delim === '}') return '\\}';
  if (delim === '||') return '\\|';
  if (delim === 'langle') return '\\langle';
  if (delim === 'rangle') return '\\rangle';
  if (delim === 'lfloor') return '\\lfloor';
  if (delim === 'rfloor') return '\\rfloor';
  if (delim === 'lceil') return '\\lceil';
  if (delim === 'rceil') return '\\rceil';
  if (delim === '.' || delim === 'none') return '.';
  return delim || (side === 'left' ? '(' : ')');
}

/* ============================================================================
 * 2. PARSER: LaTeX -> MathRow AST
 * ========================================================================== */

function skipWs(src: string, idx: number): number {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

function readBalancedGroup(src: string, idx: number): { content: string; nextIdx: number } | null {
  let i = skipWs(src, idx);
  if (i >= src.length) return null;
  if (src[i] !== '{') {
    if (src[i] === '\\') {
      const m = /^(\\[A-Za-z]+|\\.)/.exec(src.slice(i));
      if (m) return { content: m[1], nextIdx: i + m[1].length };
    }
    return { content: src[i], nextIdx: i + 1 };
  }
  let depth = 0;
  const start = i + 1;
  while (i < src.length) {
    if (src[i] === '\\' && i + 1 < src.length) {
      i += 2;
      continue;
    }
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return { content: src.slice(start, i), nextIdx: i + 1 };
    }
    i++;
  }
  return { content: src.slice(start), nextIdx: src.length };
}

function readOptionalBracket(src: string, idx: number): { content: string; nextIdx: number } | null {
  const i = skipWs(src, idx);
  if (i >= src.length || src[i] !== '[') return null;
  let cursor = i + 1;
  let depth = 0;
  while (cursor < src.length) {
    if (src[cursor] === '{') depth++;
    else if (src[cursor] === '}') depth--;
    else if (src[cursor] === ']' && depth <= 0) {
      return { content: src.slice(i + 1, cursor), nextIdx: cursor + 1 };
    }
    cursor++;
  }
  return null;
}

function splitTopLevelMatrix(body: string): string[][] {
  const rows: string[] = [];
  let rowBuf = '';
  let braceDepth = 0;
  let envDepth = 0;

  let i = 0;
  while (i < body.length) {
    if (body.startsWith('\\begin{', i)) {
      envDepth++;
    } else if (body.startsWith('\\end{', i) && envDepth > 0) {
      envDepth--;
    }

    if (braceDepth === 0 && envDepth === 0 && body.startsWith('\\\\', i)) {
      rows.push(rowBuf.trim());
      rowBuf = '';
      i += 2;
      continue;
    }

    if (body[i] === '\\' && i + 1 < body.length) {
      rowBuf += body.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (body[i] === '{') braceDepth++;
    else if (body[i] === '}' && braceDepth > 0) braceDepth--;

    rowBuf += body[i];
    i++;
  }
  if (rowBuf.trim().length > 0 || rows.length === 0) {
    rows.push(rowBuf.trim());
  }

  return rows
    .filter((r) => r.length > 0)
    .map((rowStr) => {
      const cells: string[] = [];
      let cellBuf = '';
      let bDepth = 0;
      let eDepth = 0;
      let j = 0;
      while (j < rowStr.length) {
        if (rowStr.startsWith('\\begin{', j)) eDepth++;
        else if (rowStr.startsWith('\\end{', j) && eDepth > 0) eDepth--;
        if (bDepth === 0 && eDepth === 0 && rowStr[j] === '&') {
          cells.push(cellBuf.trim());
          cellBuf = '';
          j++;
          continue;
        }
        if (rowStr[j] === '\\' && j + 1 < rowStr.length) {
          cellBuf += rowStr.slice(j, j + 2);
          j += 2;
          continue;
        }
        if (rowStr[j] === '{') bDepth++;
        else if (rowStr[j] === '}' && bDepth > 0) bDepth--;
        cellBuf += rowStr[j];
        j++;
      }
      cells.push(cellBuf.trim());
      return cells;
    });
}

function findMatchingRightDelim(src: string, startIdx: number): {
  inner: string;
  rightToken: string;
  nextIdx: number;
} | null {
  let depth = 1;
  let i = startIdx;
  while (i < src.length) {
    if (src.startsWith('\\left', i)) {
      depth++;
      i += 5;
      continue;
    }
    if (src.startsWith('\\right', i)) {
      depth--;
      if (depth === 0) {
        const afterRight = skipWs(src, i + 6);
        let rightToken = ')';
        let nextIdx = afterRight;
        if (src.startsWith('\\rangle', afterRight)) {
          rightToken = 'rangle';
          nextIdx = afterRight + 7;
        } else if (src.startsWith('\\rfloor', afterRight)) {
          rightToken = 'rfloor';
          nextIdx = afterRight + 7;
        } else if (src.startsWith('\\rceil', afterRight)) {
          rightToken = 'rceil';
          nextIdx = afterRight + 6;
        } else if (src.startsWith('\\}', afterRight)) {
          rightToken = '}';
          nextIdx = afterRight + 2;
        } else if (src.startsWith('\\|', afterRight)) {
          rightToken = '||';
          nextIdx = afterRight + 2;
        } else if (afterRight < src.length) {
          rightToken = src[afterRight] === '.' ? '' : src[afterRight];
          nextIdx = afterRight + 1;
        }
        return { inner: src.slice(startIdx, i), rightToken, nextIdx };
      }
      i += 6;
      continue;
    }
    i++;
  }
  return null;
}

function cleanPlaceholder(row: MathRow): MathRow {
  if (row.length === 1 && row[0].type === 'raw' && row[0].latex === '\\square') {
    return [];
  }
  return row;
}

export function parseLatexToAst(latex: string): MathRow {
  const src = (latex || '').trim();
  if (!src) return [];
  const result: MathRow = [];
  let i = 0;

  while (i < src.length) {
    i = skipWs(src, i);
    if (i >= src.length) break;

    let atom: MathNode | null = null;
    let expandGroupInto: MathRow | null = null;

    // 1. \begin{env}...\end{env}
    const beginM = /^\\begin\{(pmatrix|bmatrix|vmatrix|Bmatrix|matrix|cases|aligned)\}/.exec(src.slice(i));
    if (beginM) {
      const env = beginM[1] as MatrixEnvKind;
      const endTag = `\\end{${env}}`;
      const endIdx = src.indexOf(endTag, i + beginM[0].length);
      if (endIdx !== -1) {
        const body = src.slice(i + beginM[0].length, endIdx);
        const rawGrid = splitTopLevelMatrix(body);
        const maxRowLen = Math.max(1, ...rawGrid.map((r) => r.length));
        const maxCols =
          env === 'cases' || env === 'aligned'
            ? Math.min(2, maxRowLen)
            : maxRowLen;
        const rows: MathRow[][] = rawGrid.map((r) => {
          const cells = r.map((cell) => cleanPlaceholder(parseLatexToAst(cell)));
          while (cells.length < maxCols) cells.push([]);
          return cells;
        });
        atom = { id: nextMathId('m'), type: 'matrix', env, rows };
        i = endIdx + endTag.length;
      }
    }

    // 2. \left ... \right
    if (!atom && src.startsWith('\\left', i)) {
      const afterLeft = skipWs(src, i + 5);
      let leftToken = '(';
      let innerStart = afterLeft;
      if (src.startsWith('\\langle', afterLeft)) {
        leftToken = 'langle';
        innerStart = afterLeft + 7;
      } else if (src.startsWith('\\lfloor', afterLeft)) {
        leftToken = 'lfloor';
        innerStart = afterLeft + 7;
      } else if (src.startsWith('\\lceil', afterLeft)) {
        leftToken = 'lceil';
        innerStart = afterLeft + 6;
      } else if (src.startsWith('\\{', afterLeft)) {
        leftToken = '{';
        innerStart = afterLeft + 2;
      } else if (src.startsWith('\\|', afterLeft)) {
        leftToken = '||';
        innerStart = afterLeft + 2;
      } else if (afterLeft < src.length) {
        leftToken = src[afterLeft] === '.' ? '' : src[afterLeft];
        innerStart = afterLeft + 1;
      }
      const matched = findMatchingRightDelim(src, innerStart);
      if (matched) {
        atom = {
          id: nextMathId('d'),
          type: 'delim',
          left: leftToken,
          right: matched.rightToken,
          body: cleanPlaceholder(parseLatexToAst(matched.inner)),
        };
        i = matched.nextIdx;
      }
    }

    // 3. \frac / \dfrac / \tfrac / \binom
    if (!atom) {
      const fracCmd = /^\\(?:d?t?frac|binom)(?![A-Za-z])/.exec(src.slice(i));
      if (fracCmd) {
        const isBinom = fracCmd[0] === '\\binom';
        const numG = readBalancedGroup(src, i + fracCmd[0].length);
        const denG = numG ? readBalancedGroup(src, numG.nextIdx) : null;
        if (numG && denG) {
          atom = {
            id: nextMathId('f'),
            type: 'frac',
            num: cleanPlaceholder(parseLatexToAst(numG.content)),
            den: cleanPlaceholder(parseLatexToAst(denG.content)),
            ...(isBinom ? { binom: true } : {}),
          };
          i = denG.nextIdx;
        }
      }
    }

    // 4. \sqrt[n]{body} or \sqrt{body}
    if (!atom && /^\\sqrt(?![A-Za-z])/.test(src.slice(i))) {
      let cursor = i + 5;
      const opt = readOptionalBracket(src, cursor);
      if (opt) cursor = opt.nextIdx;
      const bodyG = readBalancedGroup(src, cursor);
      if (bodyG) {
        atom = {
          id: nextMathId('r'),
          type: 'sqrt',
          hasIndex: !!opt,
          index: opt ? cleanPlaceholder(parseLatexToAst(opt.content)) : [],
          body: cleanPlaceholder(parseLatexToAst(bodyG.content)),
        };
        i = bodyG.nextIdx;
      }
    }

    // 5. \lim_{...}
    if (!atom && /^\\lim(?![A-Za-z])/.test(src.slice(i))) {
      let cursor = skipWs(src, i + 4);
      let sub: MathRow = makeChars('x').concat([
        { id: nextMathId('s'), type: 'symbol', display: '→', latex: '\\to' },
        { id: nextMathId('s'), type: 'symbol', display: '∞', latex: '\\infty' },
      ]);
      if (src[cursor] === '_') {
        const g = readBalancedGroup(src, cursor + 1);
        if (g) {
          sub = cleanPlaceholder(parseLatexToAst(g.content));
          cursor = g.nextIdx;
        }
      }
      atom = { id: nextMathId('l'), type: 'limit', sub };
      i = cursor;
    }

    // 6. N-ary operators (\sum, \prod, \coprod, \int, \iint, \iiint, \oint, \oiint, \bigcup, \bigcap, \bigvee, \bigwedge, \bigoplus, \bigotimes)
    if (!atom) {
      const naryM =
        /^\\(sum|coprod|prod|iiint|iint|oiint|oint|int|bigcup|bigcap|bigvee|bigwedge|bigoplus|bigotimes)(?![A-Za-z])/.exec(
          src.slice(i)
        );
      if (naryM) {
        const op = naryM[1] as NaryOpKind;
        let cursor = i + naryM[0].length;
        let lower: MathRow | undefined;
        let upper: MathRow | undefined;
        for (let pass = 0; pass < 2; pass++) {
          cursor = skipWs(src, cursor);
          if (src[cursor] === '_' && lower === undefined) {
            const g = readBalancedGroup(src, cursor + 1);
            if (g) {
              lower = cleanPlaceholder(parseLatexToAst(g.content));
              cursor = g.nextIdx;
            }
          } else if (src[cursor] === '^' && upper === undefined) {
            const g = readBalancedGroup(src, cursor + 1);
            if (g) {
              upper = cleanPlaceholder(parseLatexToAst(g.content));
              cursor = g.nextIdx;
            }
          }
        }
        atom = {
          id: nextMathId('n'),
          type: 'nary',
          op,
          ...(lower !== undefined ? { lower } : {}),
          ...(upper !== undefined ? { upper } : {}),
        };
        i = cursor;
      }
    }

    // 7. Accents & Math Styles (\bar, \hat, \vec, \overrightarrow, \tilde, \dot, \ddot, \overline, \underline, \overbrace, \underbrace, \mathbf, \mathcal)
    if (!atom) {
      const accM =
        /^\\(bar|hat|overrightarrow|vec|tilde|ddot|dot|overline|underline|overbrace|underbrace|mathbf|mathcal)(?![A-Za-z])/.exec(
          src.slice(i)
        );
      if (accM) {
        const kind = accM[1] as AccentKind;
        const g = readBalancedGroup(src, i + accM[0].length);
        if (g) {
          atom = {
            id: nextMathId('a'),
            type: 'accent',
            kind,
            body: cleanPlaceholder(parseLatexToAst(g.content)),
          };
          i = g.nextIdx;
        }
      }
    }

    // 8. Text (\text, \mathrm)
    if (!atom) {
      const txtM = /^\\(?:text|mathrm)(?![A-Za-z])/.exec(src.slice(i));
      if (txtM) {
        const g = readBalancedGroup(src, i + txtM[0].length);
        if (g) {
          atom = {
            id: nextMathId('t'),
            type: 'text',
            body: g.content.split('').map((ch) => ({ id: nextMathId('c'), type: 'char', value: ch })),
          };
          i = g.nextIdx;
        }
      }
    }

    // 9. \mathbb{R|N|Z|Q|C|P|E}
    if (!atom && /^\\mathbb(?![A-Za-z])/.test(src.slice(i))) {
      const g = readBalancedGroup(src, i + 7);
      if (g) {
        const cmd = `\\mathbb{${g.content.trim()}}`;
        const sym = findSymbolByCommand(cmd);
        atom = sym
          ? { id: nextMathId('s'), type: 'symbol', display: sym.display, latex: sym.latex }
          : { id: nextMathId('w'), type: 'raw', latex: cmd };
        i = g.nextIdx;
      }
    }

    // 10. Explicit spacing commands (\, \; \: \! \quad \qquad \ )
    if (!atom && /^\\([,;!: ]|(?:qquad|quad)(?![A-Za-z]))/.test(src.slice(i))) {
      const spM = /^\\(qquad|quad|[,;!: ])/.exec(src.slice(i));
      if (spM) {
        i += spM[0].length;
        const tok = spM[1];
        if (tok === '!') {
          continue;
        }
        const kind: MathSpaceKind =
          tok === 'qquad'
            ? 'qquad'
            : tok === 'quad'
            ? 'quad'
            : tok === ';' || tok === ':'
            ? 'med'
            : tok === ','
            ? 'thin'
            : 'space';
        atom = { id: nextMathId('p'), type: 'space', kind };
      }
    }

    // 11. Other commands (\alpha, \sin, \square, etc.)
    if (!atom && src[i] === '\\') {
      const cmdM = /^(\\[A-Za-z]+|\\.)/.exec(src.slice(i));
      if (cmdM) {
        const cmd = cmdM[1];
        i += cmd.length;
        const cmdName = cmd.slice(1);
        if (cmd === '\\square') {
          atom = { id: nextMathId('w'), type: 'raw', latex: '\\square' };
        } else if (KNOWN_FUNCTIONS.has(cmdName)) {
          atom = { id: nextMathId('fn'), type: 'func', name: cmdName };
        } else if (cmd === '\\{' || cmd === '\\}') {
          atom = { id: nextMathId('c'), type: 'char', value: cmd[1] };
        } else {
          const sym = findSymbolByCommand(cmd);
          atom = sym
            ? { id: nextMathId('s'), type: 'symbol', display: sym.display, latex: sym.latex }
            : { id: nextMathId('w'), type: 'raw', latex: cmd };
        }
      }
    }

    // 12. Braced group { ... }
    if (!atom && src[i] === '{') {
      const g = readBalancedGroup(src, i);
      if (g) {
        expandGroupInto = cleanPlaceholder(parseLatexToAst(g.content));
        i = g.nextIdx;
      }
    }

    // 13. Single character
    if (!atom && !expandGroupInto) {
      const ch = src[i];
      if (ch === '^' || ch === '_') {
        // Leading script without preceding atom
        atom = { id: nextMathId('c'), type: 'char', value: ' ' };
      } else {
        atom = { id: nextMathId('c'), type: 'char', value: ch };
        i++;
      }
    }

    // Check postfix sub/sup (^ and _)
    let sub: MathRow | undefined;
    let sup: MathRow | undefined;
    let hasScripts = false;

    while (i < src.length) {
      const peek = skipWs(src, i);
      if (src[peek] === '_' && sub === undefined) {
        const g = readBalancedGroup(src, peek + 1);
        if (g) {
          sub = cleanPlaceholder(parseLatexToAst(g.content));
          i = g.nextIdx;
          hasScripts = true;
          continue;
        }
      }
      if (src[peek] === '^' && sup === undefined) {
        const g = readBalancedGroup(src, peek + 1);
        if (g) {
          sup = cleanPlaceholder(parseLatexToAst(g.content));
          i = g.nextIdx;
          hasScripts = true;
          continue;
        }
      }
      break;
    }

    if (hasScripts) {
      const baseNodes = expandGroupInto ?? (atom ? [atom] : []);
      if (
        baseNodes.length === 1 &&
        baseNodes[0].type === 'nary' &&
        baseNodes[0].lower === undefined &&
        baseNodes[0].upper === undefined
      ) {
        const n = baseNodes[0];
        result.push({
          ...n,
          ...(sub !== undefined ? { lower: sub } : {}),
          ...(sup !== undefined ? { upper: sup } : {}),
        });
      } else {
        result.push({
          id: nextMathId('s'),
          type: 'script',
          base: baseNodes,
          ...(sub !== undefined ? { sub } : {}),
          ...(sup !== undefined ? { sup } : {}),
        });
      }
    } else if (expandGroupInto) {
      result.push(...expandGroupInto);
    } else if (atom) {
      result.push(atom);
    }
  }

  return result;
}

/* ============================================================================
 * 3. AST TREE & CURSOR NAVIGATION HELPERS
 * ========================================================================== */

export function pathsEqual(a: SlotPathSegment[], b: SlotPathSegment[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].nodeId !== b[i].nodeId || a[i].slot !== b[i].slot) return false;
  }
  return true;
}

export function getChildSlotsForNode(node: MathNode): { slot: string; row: MathRow }[] {
  switch (node.type) {
    case 'frac':
      return [
        { slot: 'num', row: node.num },
        { slot: 'den', row: node.den },
      ];
    case 'sqrt':
      return node.hasIndex
        ? [
            { slot: 'index', row: node.index },
            { slot: 'body', row: node.body },
          ]
        : [{ slot: 'body', row: node.body }];
    case 'script': {
      const slots: { slot: string; row: MathRow }[] = [{ slot: 'base', row: node.base }];
      if (node.sub !== undefined) slots.push({ slot: 'sub', row: node.sub });
      if (node.sup !== undefined) slots.push({ slot: 'sup', row: node.sup });
      return slots;
    }
    case 'nary': {
      const slots: { slot: string; row: MathRow }[] = [];
      if (node.lower !== undefined) slots.push({ slot: 'lower', row: node.lower });
      if (node.upper !== undefined) slots.push({ slot: 'upper', row: node.upper });
      return slots;
    }
    case 'limit':
      return [{ slot: 'sub', row: node.sub }];
    case 'accent':
      return [{ slot: 'body', row: node.body }];
    case 'delim':
      return [{ slot: 'body', row: node.body }];
    case 'matrix': {
      const slots: { slot: string; row: MathRow }[] = [];
      node.rows.forEach((r, ri) =>
        r.forEach((cell, ci) => {
          slots.push({ slot: `cell:${ri}:${ci}`, row: cell });
        })
      );
      return slots;
    }
    case 'text':
      return [{ slot: 'body', row: node.body }];
    default:
      return [];
  }
}

export function getRowAtPath(root: MathRow, path: SlotPathSegment[]): MathRow | null {
  let current: MathRow = root;
  for (const seg of path) {
    const node = current.find((n) => n.id === seg.nodeId);
    if (!node) return null;
    const found = getChildSlotsForNode(node).find((s) => s.slot === seg.slot);
    if (!found) return null;
    current = found.row;
  }
  return current;
}

export function updateRowAtPath(
  root: MathRow,
  path: SlotPathSegment[],
  updater: (row: MathRow) => MathRow
): MathRow {
  if (path.length === 0) {
    return updater(root);
  }
  const [head, ...rest] = path;
  return root.map((node) => {
    if (node.id !== head.nodeId) return node;
    const applySlot = (targetRow: MathRow) => updateRowAtPath(targetRow, rest, updater);
    switch (node.type) {
      case 'frac':
        if (head.slot === 'num') return { ...node, num: applySlot(node.num) };
        if (head.slot === 'den') return { ...node, den: applySlot(node.den) };
        return node;
      case 'sqrt':
        if (head.slot === 'index') return { ...node, index: applySlot(node.index) };
        if (head.slot === 'body') return { ...node, body: applySlot(node.body) };
        return node;
      case 'script':
        if (head.slot === 'base') return { ...node, base: applySlot(node.base) };
        if (head.slot === 'sub' && node.sub !== undefined) return { ...node, sub: applySlot(node.sub) };
        if (head.slot === 'sup' && node.sup !== undefined) return { ...node, sup: applySlot(node.sup) };
        return node;
      case 'nary':
        if (head.slot === 'lower' && node.lower !== undefined)
          return { ...node, lower: applySlot(node.lower) };
        if (head.slot === 'upper' && node.upper !== undefined)
          return { ...node, upper: applySlot(node.upper) };
        return node;
      case 'limit':
        if (head.slot === 'sub') return { ...node, sub: applySlot(node.sub) };
        return node;
      case 'accent':
        if (head.slot === 'body') return { ...node, body: applySlot(node.body) };
        return node;
      case 'delim':
        if (head.slot === 'body') return { ...node, body: applySlot(node.body) };
        return node;
      case 'matrix': {
        const m = /^cell:(\d+):(\d+)$/.exec(head.slot);
        if (!m) return node;
        const ri = Number(m[1]);
        const ci = Number(m[2]);
        return {
          ...node,
          rows: node.rows.map((r, rIdx) =>
            rIdx === ri ? r.map((c, cIdx) => (cIdx === ci ? applySlot(c) : c)) : r
          ),
        };
      }
      case 'text':
        if (head.slot === 'body') return { ...node, body: applySlot(node.body) };
        return node;
      default:
        return node;
    }
  });
}

export function clampCursor(root: MathRow, cursor: AstCursor): AstCursor {
  const row = getRowAtPath(root, cursor.path);
  if (!row) return { path: [], offset: root.length };
  return {
    path: cursor.path,
    offset: Math.max(0, Math.min(row.length, cursor.offset)),
  };
}

export function listAllSlotPaths(root: MathRow, prefix: SlotPathSegment[] = []): SlotPathSegment[][] {
  const paths: SlotPathSegment[][] = [prefix];
  for (const node of root) {
    const childSlots = getChildSlotsForNode(node);
    for (const cs of childSlots) {
      paths.push(...listAllSlotPaths(cs.row, [...prefix, { nodeId: node.id, slot: cs.slot }]));
    }
  }
  return paths;
}

export function moveCursorRight(root: MathRow, rawCursor: AstCursor): AstCursor {
  const cursor = clampCursor(root, rawCursor);
  const row = getRowAtPath(root, cursor.path);
  if (!row) return cursor;

  // Step into compound structure if cursor is right before one
  if (cursor.offset < row.length) {
    const nextNode = row[cursor.offset];
    const children = getChildSlotsForNode(nextNode);
    if (children.length > 0) {
      return {
        path: [...cursor.path, { nodeId: nextNode.id, slot: children[0].slot }],
        offset: 0,
      };
    }
    return { path: cursor.path, offset: cursor.offset + 1 };
  }

  // At end of current slot -> jump to next sibling slot or exit to parent
  if (cursor.path.length === 0) return cursor;
  const parentPath = cursor.path.slice(0, -1);
  const lastSeg = cursor.path[cursor.path.length - 1];
  const parentRow = getRowAtPath(root, parentPath);
  if (!parentRow) return cursor;
  const parentNodeIdx = parentRow.findIndex((n) => n.id === lastSeg.nodeId);
  if (parentNodeIdx === -1) return cursor;
  const parentNode = parentRow[parentNodeIdx];
  const siblings = getChildSlotsForNode(parentNode);
  const slotIdx = siblings.findIndex((s) => s.slot === lastSeg.slot);
  if (slotIdx !== -1 && slotIdx + 1 < siblings.length) {
    return {
      path: [...parentPath, { nodeId: parentNode.id, slot: siblings[slotIdx + 1].slot }],
      offset: 0,
    };
  }
  return { path: parentPath, offset: parentNodeIdx + 1 };
}

export function moveCursorLeft(root: MathRow, rawCursor: AstCursor): AstCursor {
  const cursor = clampCursor(root, rawCursor);
  const row = getRowAtPath(root, cursor.path);
  if (!row) return cursor;

  if (cursor.offset > 0) {
    const prevNode = row[cursor.offset - 1];
    const children = getChildSlotsForNode(prevNode);
    if (children.length > 0) {
      const lastChild = children[children.length - 1];
      return {
        path: [...cursor.path, { nodeId: prevNode.id, slot: lastChild.slot }],
        offset: lastChild.row.length,
      };
    }
    return { path: cursor.path, offset: cursor.offset - 1 };
  }

  // At start of current slot -> previous sibling slot or exit before node
  if (cursor.path.length === 0) return cursor;
  const parentPath = cursor.path.slice(0, -1);
  const lastSeg = cursor.path[cursor.path.length - 1];
  const parentRow = getRowAtPath(root, parentPath);
  if (!parentRow) return cursor;
  const parentNodeIdx = parentRow.findIndex((n) => n.id === lastSeg.nodeId);
  if (parentNodeIdx === -1) return cursor;
  const parentNode = parentRow[parentNodeIdx];
  const siblings = getChildSlotsForNode(parentNode);
  const slotIdx = siblings.findIndex((s) => s.slot === lastSeg.slot);
  if (slotIdx > 0) {
    const prevSlot = siblings[slotIdx - 1];
    return {
      path: [...parentPath, { nodeId: parentNode.id, slot: prevSlot.slot }],
      offset: prevSlot.row.length,
    };
  }
  return { path: parentPath, offset: parentNodeIdx };
}

export function moveCursorVertical(
  root: MathRow,
  rawCursor: AstCursor,
  direction: 'up' | 'down'
): AstCursor {
  const cursor = clampCursor(root, rawCursor);
  // Walk up from deepest slot looking for vertical relationship (frac, script, nary, matrix)
  for (let depth = cursor.path.length - 1; depth >= 0; depth--) {
    const seg = cursor.path[depth];
    const parentPath = cursor.path.slice(0, depth);
    const parentRow = getRowAtPath(root, parentPath);
    const node = parentRow?.find((n) => n.id === seg.nodeId);
    if (!node) continue;

    if (node.type === 'frac') {
      if (direction === 'down' && seg.slot === 'num') {
        return { path: [...parentPath, { nodeId: node.id, slot: 'den' }], offset: node.den.length };
      }
      if (direction === 'up' && seg.slot === 'den') {
        return { path: [...parentPath, { nodeId: node.id, slot: 'num' }], offset: node.num.length };
      }
    }

    if (node.type === 'script') {
      if (direction === 'up' && seg.slot === 'sub' && node.sup !== undefined) {
        return { path: [...parentPath, { nodeId: node.id, slot: 'sup' }], offset: node.sup.length };
      }
      if (direction === 'up' && seg.slot === 'base' && node.sup !== undefined) {
        return { path: [...parentPath, { nodeId: node.id, slot: 'sup' }], offset: node.sup.length };
      }
      if (direction === 'down' && seg.slot === 'sup') {
        if (node.sub !== undefined) {
          return { path: [...parentPath, { nodeId: node.id, slot: 'sub' }], offset: node.sub.length };
        }
        return { path: [...parentPath, { nodeId: node.id, slot: 'base' }], offset: node.base.length };
      }
      if (direction === 'down' && seg.slot === 'base' && node.sub !== undefined) {
        return { path: [...parentPath, { nodeId: node.id, slot: 'sub' }], offset: node.sub.length };
      }
    }

    if (node.type === 'nary') {
      if (direction === 'up' && seg.slot === 'lower' && node.upper !== undefined) {
        return { path: [...parentPath, { nodeId: node.id, slot: 'upper' }], offset: node.upper.length };
      }
      if (direction === 'down' && seg.slot === 'upper' && node.lower !== undefined) {
        return { path: [...parentPath, { nodeId: node.id, slot: 'lower' }], offset: node.lower.length };
      }
    }

    if (node.type === 'matrix') {
      const m = /^cell:(\d+):(\d+)$/.exec(seg.slot);
      if (m) {
        const r = Number(m[1]);
        const c = Number(m[2]);
        const nextR = direction === 'down' ? r + 1 : r - 1;
        if (nextR >= 0 && nextR < node.rows.length) {
          const targetCell = node.rows[nextR][c];
          return {
            path: [...parentPath, { nodeId: node.id, slot: `cell:${nextR}:${c}` }],
            offset: targetCell.length,
          };
        }
      }
    }
  }
  return cursor;
}

export function moveCursorTab(root: MathRow, rawCursor: AstCursor, backwards = false): AstCursor {
  const cursor = clampCursor(root, rawCursor);
  const all = listAllSlotPaths(root).filter((p) => {
    if (p.length === 0) return true;
    const last = p[p.length - 1];
    // Don't stop unnecessarily inside base if empty, still fine to visit editable slots
    return !!last;
  });
  const idx = all.findIndex((p) => pathsEqual(p, cursor.path));
  if (idx === -1) return { path: [], offset: root.length };
  const nextIdx = backwards ? (idx - 1 + all.length) % all.length : (idx + 1) % all.length;
  const targetPath = all[nextIdx];
  const targetRow = getRowAtPath(root, targetPath);
  return { path: targetPath, offset: targetRow ? targetRow.length : 0 };
}

/* ============================================================================
 * 4. AST EDITING, WORD SHORTCUTS & STRUCTURE INSERTIONS
 * ========================================================================== */

export interface EditResult {
  root: MathRow;
  cursor: AstCursor;
  selection: AstSelection | null;
}

export function deleteSelectedRange(
  root: MathRow,
  selection: AstSelection | null
): { root: MathRow; cursor: AstCursor } | null {
  if (!selection || selection.start === selection.end) return null;
  const min = Math.min(selection.start, selection.end);
  const max = Math.max(selection.start, selection.end);
  const nextRoot = updateRowAtPath(root, selection.path, (row) => [
    ...row.slice(0, min),
    ...row.slice(max),
  ]);
  return {
    root: nextRoot,
    cursor: { path: selection.path, offset: min },
  };
}

export function extractPrecedingCommandHint(root: MathRow, cursor: AstCursor): string | null {
  const row = getRowAtPath(root, cursor.path);
  if (!row) return null;
  let i = cursor.offset - 1;
  const chars: string[] = [];
  while (i >= 0) {
    const cur = row[i];
    if (cur.type === 'char' && /[A-Za-z]/.test(cur.value)) {
      chars.unshift(cur.value);
      i--;
    } else {
      break;
    }
  }
  const slashNode = i >= 0 ? row[i] : null;
  if (slashNode && slashNode.type === 'char' && slashNode.value === '\\' && chars.length > 0) {
    return `\\${chars.join('')}`;
  }
  return null;
}

export function resolveBackslashCommand(
  root: MathRow,
  rawCursor: AstCursor
): EditResult | null {
  const cursor = clampCursor(root, rawCursor);
  const row = getRowAtPath(root, cursor.path);
  if (!row) return null;

  let startIdx = cursor.offset - 1;
  const letters: string[] = [];
  while (startIdx >= 0) {
    const cur = row[startIdx];
    if (cur.type === 'char' && /[A-Za-z]/.test(cur.value)) {
      letters.unshift(cur.value);
      startIdx--;
    } else {
      break;
    }
  }
  const slashNode = startIdx >= 0 ? row[startIdx] : null;
  if (!slashNode || slashNode.type !== 'char' || slashNode.value !== '\\' || letters.length === 0) {
    return null;
  }

  const word = letters.join('');
  const cmd = `\\${word}`;

  const removeCommandPrefix = (): { root: MathRow; cursor: AstCursor } => {
    const nextRoot = updateRowAtPath(root, cursor.path, (r) => [
      ...r.slice(0, startIdx),
      ...r.slice(cursor.offset),
    ]);
    return { root: nextRoot, cursor: { path: cursor.path, offset: startIdx } };
  };

  // Structural keywords (\frac, \sqrt, \sum, \int, \prod, \lim, \vec, \hat, \bar, \tilde, \matrix, \cases, \aligned, \binom)
  if (word === 'frac') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, { kind: 'frac' });
  }
  if (word === 'binom') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, { kind: 'binom' });
  }
  if (word === 'sqrt') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, { kind: 'sqrt', hasIndex: false });
  }
  if (word === 'nroot') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, { kind: 'sqrt', hasIndex: true });
  }
  if (
    word === 'sum' ||
    word === 'prod' ||
    word === 'coprod' ||
    word === 'int' ||
    word === 'iint' ||
    word === 'iiint' ||
    word === 'oint' ||
    word === 'oiint' ||
    word === 'bigcup' ||
    word === 'bigcap' ||
    word === 'bigvee' ||
    word === 'bigwedge' ||
    word === 'bigoplus' ||
    word === 'bigotimes'
  ) {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, {
      kind: 'nary',
      op: word as NaryOpKind,
      withLimits: true,
    });
  }
  if (word === 'lim') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, { kind: 'limit' });
  }
  if (
    word === 'bar' ||
    word === 'hat' ||
    word === 'vec' ||
    word === 'overrightarrow' ||
    word === 'tilde' ||
    word === 'dot' ||
    word === 'ddot' ||
    word === 'overline' ||
    word === 'underline' ||
    word === 'overbrace' ||
    word === 'underbrace' ||
    word === 'mathbf' ||
    word === 'mathcal'
  ) {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, {
      kind: 'accent',
      accent: word as AccentKind,
    });
  }
  if (word === 'matrix') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, {
      kind: 'matrix',
      env: 'pmatrix',
      rows: 2,
      cols: 2,
    });
  }
  if (word === 'cases' || word === 'sistema' || word === 'system') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, {
      kind: 'matrix',
      env: 'cases',
      rows: 2,
      cols: 1,
    });
  }
  if (word === 'aligned') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, {
      kind: 'matrix',
      env: 'aligned',
      rows: 2,
      cols: 2,
    });
  }
  if (word === 'quad' || word === 'qquad' || word === 'space') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, {
      kind: 'space',
      spaceKind: word as MathSpaceKind,
    });
  }
  if (word === 'text') {
    const stripped = removeCommandPrefix();
    return insertStructureAtCursor(stripped.root, stripped.cursor, null, { kind: 'text' });
  }

  // Known functions
  if (KNOWN_FUNCTIONS.has(word)) {
    const fnNode: MathNode = { id: nextMathId('fn'), type: 'func', name: word };
    const nextRoot = updateRowAtPath(root, cursor.path, (r) => [
      ...r.slice(0, startIdx),
      fnNode,
      ...r.slice(cursor.offset),
    ]);
    return {
      root: nextRoot,
      cursor: { path: cursor.path, offset: startIdx + 1 },
      selection: null,
    };
  }

  // Blackboard sets (\R, \N, \Z, \Q, \C, \P, \E)
  const bbMap: Record<string, string> = {
    R: '\\mathbb{R}',
    N: '\\mathbb{N}',
    Z: '\\mathbb{Z}',
    Q: '\\mathbb{Q}',
    C: '\\mathbb{C}',
    P: '\\mathbb{P}',
    E: '\\mathbb{E}',
  };
  const sym = findSymbolByCommand(bbMap[word] || cmd);
  if (sym) {
    const symNode: MathNode = {
      id: nextMathId('s'),
      type: 'symbol',
      display: sym.display,
      latex: sym.latex,
    };
    const nextRoot = updateRowAtPath(root, cursor.path, (r) => [
      ...r.slice(0, startIdx),
      symNode,
      ...r.slice(cursor.offset),
    ]);
    return {
      root: nextRoot,
      cursor: { path: cursor.path, offset: startIdx + 1 },
      selection: null,
    };
  }

  return null;
}

export function insertNodesAtCursor(
  root: MathRow,
  rawCursor: AstCursor,
  selection: AstSelection | null,
  nodes: MathNode[]
): EditResult {
  let curRoot = root;
  let cursor = clampCursor(root, rawCursor);
  const del = deleteSelectedRange(curRoot, selection);
  if (del) {
    curRoot = del.root;
    cursor = del.cursor;
  }

  const nextRoot = updateRowAtPath(curRoot, cursor.path, (row) => [
    ...row.slice(0, cursor.offset),
    ...nodes,
    ...row.slice(cursor.offset),
  ]);
  return {
    root: nextRoot,
    cursor: { path: cursor.path, offset: cursor.offset + nodes.length },
    selection: null,
  };
}

function isInsideTextNode(root: MathRow, path: SlotPathSegment[]): boolean {
  let cur = root;
  for (const seg of path) {
    const n = cur.find((x) => x.id === seg.nodeId);
    if (!n) break;
    if (n.type === 'text') return true;
    const found = getChildSlotsForNode(n).find((s) => s.slot === seg.slot);
    if (!found) break;
    cur = found.row;
  }
  return false;
}

export function handleTypedCharacter(
  root: MathRow,
  rawCursor: AstCursor,
  selection: AstSelection | null,
  key: string
): EditResult {
  // Wrap non-empty selection cleanly when user types an opening delimiter
  if (selection && selection.start !== selection.end) {
    const wrapMap: Record<string, DelimPairKind> = {
      '(': 'paren',
      '[': 'bracket',
      '{': 'brace',
      '|': 'abs',
    };
    if (wrapMap[key]) {
      return insertStructureAtCursor(root, rawCursor, selection, {
        kind: 'delim',
        pair: wrapMap[key],
      });
    }
  }

  let curRoot = root;
  let cursor = clampCursor(root, rawCursor);
  const del = deleteSelectedRange(curRoot, selection);
  if (del) {
    curRoot = del.root;
    cursor = del.cursor;
  }

  // Inside \text{...}, keep literal characters including space and / ^ _
  if (isInsideTextNode(curRoot, cursor.path)) {
    return insertNodesAtCursor(curRoot, cursor, null, [
      { id: nextMathId('c'), type: 'char', value: key },
    ]);
  }

  // Space triggers Word UnicodeMath \command auto-conversion if preceded by \word;
  // otherwise inserts a natural horizontal math space
  if (key === ' ') {
    const resolved = resolveBackslashCommand(curRoot, cursor);
    if (resolved) return resolved;
    return insertNodesAtCursor(curRoot, cursor, null, [
      { id: nextMathId('p'), type: 'space', kind: 'space' },
    ]);
  }

  // Word-style Math AutoCorrect two-character operator ligatures (!=, <=, >=, +-, ->, =>)
  if (key === '=' || key === '-' || key === '>') {
    const row = getRowAtPath(curRoot, cursor.path);
    if (row && cursor.offset > 0) {
      const prev = row[cursor.offset - 1];
      let autoLatex: string | null = null;
      if (prev.type === 'char') {
        const pair = `${prev.value}${key}`;
        if (pair === '!=') autoLatex = '\\neq';
        else if (pair === '<=') autoLatex = '\\leq';
        else if (pair === '>=') autoLatex = '\\geq';
        else if (pair === '+-') autoLatex = '\\pm';
        else if (pair === '->') autoLatex = '\\to';
        else if (pair === '=>') autoLatex = '\\Rightarrow';
      }
      if (autoLatex) {
        const sym = findSymbolByCommand(autoLatex);
        if (sym) {
          const symNode: MathNode = {
            id: nextMathId('s'),
            type: 'symbol',
            display: sym.display,
            latex: sym.latex,
          };
          const nextRoot = updateRowAtPath(curRoot, cursor.path, (r) => [
            ...r.slice(0, cursor.offset - 1),
            symNode,
            ...r.slice(cursor.offset),
          ]);
          return { root: nextRoot, cursor, selection: null };
        }
      }
    }
  }

  // Auto-fraction on '/' using preceding factor (letters/digits/delim/sqrt/script/accent)
  if (key === '/') {
    const row = getRowAtPath(curRoot, cursor.path);
    if (row && cursor.offset > 0) {
      let cut = cursor.offset - 1;
      const prev = row[cut];
      if (prev.type === 'char' && /[A-Za-z0-9.]/.test(prev.value)) {
        while (cut > 0) {
          const prevCut = row[cut - 1];
          if (prevCut.type === 'char' && /[A-Za-z0-9.]/.test(prevCut.value)) {
            cut--;
          } else {
            break;
          }
        }
      }
      const cutNode = row[cut];
      // If prev is operator/equals, start an empty fraction instead of stealing the operator
      const isOpChar =
        cutNode.type === 'char' && ['+', '-', '=', '<', '>', ',', ';', ':', '(', '['].includes(cutNode.value);
      const isOpSym =
        cutNode.type === 'symbol' &&
        ['\\pm', '\\mp', '\\times', '\\div', '\\cdot', '\\neq', '\\leq', '\\geq', '\\approx', '\\to', '\\Rightarrow', '='].includes(
          cutNode.latex
        );

      if (!isOpChar && !isOpSym) {
        const numNodes = row.slice(cut, cursor.offset);
        const fracNode: MathNode = {
          id: nextMathId('f'),
          type: 'frac',
          num: numNodes,
          den: [],
        };
        const nextRoot = updateRowAtPath(curRoot, cursor.path, (r) => [
          ...r.slice(0, cut),
          fracNode,
          ...r.slice(cursor.offset),
        ]);
        return {
          root: nextRoot,
          cursor: { path: [...cursor.path, { nodeId: fracNode.id, slot: 'den' }], offset: 0 },
          selection: null,
        };
      }
    }
    return insertStructureAtCursor(curRoot, cursor, null, { kind: 'frac' });
  }

  // Superscript '^' or Subscript '_'
  if (key === '^' || key === '_') {
    const isSup = key === '^';
    const row = getRowAtPath(curRoot, cursor.path);
    if (row && cursor.offset > 0) {
      const prev = row[cursor.offset - 1];
      // Attach directly to preceding script node if already one!
      if (prev.type === 'script') {
        const targetSlot = isSup ? 'sup' : 'sub';
        const nextRoot = updateRowAtPath(curRoot, cursor.path, (r) =>
          r.map((n, idx) =>
            idx === cursor.offset - 1 && n.type === 'script'
              ? {
                  ...n,
                  ...(isSup ? { sup: n.sup ?? [] } : { sub: n.sub ?? [] }),
                }
              : n
          )
        );
        const existingLen = isSup ? prev.sup?.length ?? 0 : prev.sub?.length ?? 0;
        return {
          root: nextRoot,
          cursor: { path: [...cursor.path, { nodeId: prev.id, slot: targetSlot }], offset: existingLen },
          selection: null,
        };
      }

      // Attach to preceding nary operator (\sum, \int, \prod)
      if (prev.type === 'nary') {
        const targetSlot = isSup ? 'upper' : 'lower';
        const nextRoot = updateRowAtPath(curRoot, cursor.path, (r) =>
          r.map((n, idx) =>
            idx === cursor.offset - 1 && n.type === 'nary'
              ? {
                  ...n,
                  ...(isSup ? { upper: n.upper ?? [] } : { lower: n.lower ?? [] }),
                }
              : n
          )
        );
        const existingLen = isSup ? prev.upper?.length ?? 0 : prev.lower?.length ?? 0;
        return {
          root: nextRoot,
          cursor: { path: [...cursor.path, { nodeId: prev.id, slot: targetSlot }], offset: existingLen },
          selection: null,
        };
      }

      // Check preceding atom is a valid base (not +, -, =, comma)
      const isInvalidBase =
        (prev.type === 'char' && ['+', '-', '=', '<', '>', ',', ';'].includes(prev.value)) ||
        (prev.type === 'symbol' && ['\\pm', '\\neq', '\\leq', '\\geq', '\\approx', '\\to', '\\Rightarrow'].includes(prev.latex));

      if (!isInvalidBase) {
        const scriptNode: MathNode = {
          id: nextMathId('s'),
          type: 'script',
          base: [prev],
          ...(isSup ? { sup: [] } : { sub: [] }),
        };
        const nextRoot = updateRowAtPath(curRoot, cursor.path, (r) => [
          ...r.slice(0, cursor.offset - 1),
          scriptNode,
          ...r.slice(cursor.offset),
        ]);
        return {
          root: nextRoot,
          cursor: {
            path: [...cursor.path, { nodeId: scriptNode.id, slot: isSup ? 'sup' : 'sub' }],
            offset: 0,
          },
          selection: null,
        };
      }
    }

    // Empty base script inserted at cursor
    return insertStructureAtCursor(curRoot, cursor, null, {
      kind: 'script',
      mode: isSup ? 'sup' : 'sub',
    });
  }

  return insertNodesAtCursor(curRoot, cursor, null, [
    { id: nextMathId('c'), type: 'char', value: key },
  ]);
}

export function handleKeyBackspace(
  root: MathRow,
  rawCursor: AstCursor,
  selection: AstSelection | null
): EditResult {
  const del = deleteSelectedRange(root, selection);
  if (del) {
    return { ...del, selection: null };
  }

  const cursor = clampCursor(root, rawCursor);
  const row = getRowAtPath(root, cursor.path);
  if (!row) return { root, cursor, selection: null };

  if (cursor.offset > 0) {
    const target = row[cursor.offset - 1];
    const children = getChildSlotsForNode(target);
    // If deleting a compound structure that still has content inside, enter its last slot instead of nuking it accidentally
    const hasContent = children.some((c) => c.row.length > 0);
    if (hasContent && target.type !== 'text') {
      const lastChild = children[children.length - 1];
      return {
        root,
        cursor: {
          path: [...cursor.path, { nodeId: target.id, slot: lastChild.slot }],
          offset: lastChild.row.length,
        },
        selection: null,
      };
    }

    const nextRoot = updateRowAtPath(root, cursor.path, (r) => [
      ...r.slice(0, cursor.offset - 1),
      ...r.slice(cursor.offset),
    ]);
    return {
      root: nextRoot,
      cursor: { path: cursor.path, offset: cursor.offset - 1 },
      selection: null,
    };
  }

  // Offset === 0 inside a child slot: unwrap cleanly like Word!
  if (cursor.path.length > 0) {
    const parentPath = cursor.path.slice(0, -1);
    const seg = cursor.path[cursor.path.length - 1];
    const parentRow = getRowAtPath(root, parentPath);
    const parentIdx = parentRow ? parentRow.findIndex((n) => n.id === seg.nodeId) : -1;
    const parentNode = parentRow && parentIdx >= 0 ? parentRow[parentIdx] : null;
    if (parentNode && parentRow) {
      let replacement: MathRow = [];
      let newOffset = parentIdx;
      if (parentNode.type === 'frac') {
        replacement = [...parentNode.num, ...parentNode.den];
        newOffset = parentIdx + parentNode.num.length;
      } else if (parentNode.type === 'sqrt') {
        replacement = parentNode.body;
        newOffset = parentIdx;
      } else if (parentNode.type === 'script') {
        replacement = [...parentNode.base, ...(parentNode.sub || []), ...(parentNode.sup || [])];
        newOffset = parentIdx + parentNode.base.length;
      } else if (parentNode.type === 'delim' || parentNode.type === 'accent') {
        replacement = parentNode.body;
        newOffset = parentIdx;
      } else if (parentNode.type === 'nary' || parentNode.type === 'limit') {
        replacement = [];
        newOffset = parentIdx;
      } else if (parentNode.type === 'text') {
        replacement = parentNode.body;
        newOffset = parentIdx;
      } else if (parentNode.type === 'matrix') {
        // Don't obliterate an entire matrix on backspace in empty cell; step to previous slot
        return { root, cursor: moveCursorLeft(root, cursor), selection: null };
      }

      const nextRoot = updateRowAtPath(root, parentPath, (r) => [
        ...r.slice(0, parentIdx),
        ...replacement,
        ...r.slice(parentIdx + 1),
      ]);
      return {
        root: nextRoot,
        cursor: { path: parentPath, offset: newOffset },
        selection: null,
      };
    }
  }

  return { root, cursor, selection: null };
}

export type StructureInsertSpec =
  | { kind: 'frac' }
  | { kind: 'binom' }
  | { kind: 'sqrt'; hasIndex: boolean }
  | { kind: 'script'; mode: 'sup' | 'sub' | 'both' }
  | { kind: 'nary'; op: NaryOpKind; withLimits: boolean }
  | { kind: 'limit' }
  | { kind: 'accent'; accent: AccentKind }
  | { kind: 'delim'; pair: DelimPairKind }
  | { kind: 'matrix'; env: MatrixEnvKind; rows: number; cols: number }
  | { kind: 'func'; name: string }
  | { kind: 'space'; spaceKind: MathSpaceKind }
  | { kind: 'text' };

function getDelimChars(pair: DelimPairKind): { left: string; right: string } {
  switch (pair) {
    case 'paren':
      return { left: '(', right: ')' };
    case 'bracket':
      return { left: '[', right: ']' };
    case 'brace':
      return { left: '{', right: '}' };
    case 'abs':
      return { left: '|', right: '|' };
    case 'norm':
      return { left: '||', right: '||' };
    case 'angle':
      return { left: 'langle', right: 'rangle' };
    case 'floor':
      return { left: 'lfloor', right: 'rfloor' };
    case 'ceil':
      return { left: 'lceil', right: 'rceil' };
    case 'eval':
      return { left: '', right: '|' };
  }
}

export function insertStructureAtCursor(
  root: MathRow,
  rawCursor: AstCursor,
  selection: AstSelection | null,
  spec: StructureInsertSpec
): EditResult {
  let curRoot = root;
  let cursor = clampCursor(root, rawCursor);
  let wrapped: MathRow = [];

  if (selection && selection.start !== selection.end) {
    const min = Math.min(selection.start, selection.end);
    const max = Math.max(selection.start, selection.end);
    const selRow = getRowAtPath(curRoot, selection.path);
    if (selRow) {
      wrapped = cloneAstRow(selRow.slice(min, max));
      curRoot = updateRowAtPath(curRoot, selection.path, (r) => [...r.slice(0, min), ...r.slice(max)]);
      cursor = { path: selection.path, offset: min };
    }
  }

  let newNode: MathNode;
  let focusSlot: string | null = null;

  switch (spec.kind) {
    case 'frac':
      newNode = { id: nextMathId('f'), type: 'frac', num: wrapped, den: [] };
      focusSlot = wrapped.length > 0 ? 'den' : 'num';
      break;
    case 'binom':
      newNode = { id: nextMathId('f'), type: 'frac', num: wrapped, den: [], binom: true };
      focusSlot = wrapped.length > 0 ? 'den' : 'num';
      break;
    case 'sqrt':
      newNode = { id: nextMathId('r'), type: 'sqrt', hasIndex: spec.hasIndex, index: [], body: wrapped };
      focusSlot = spec.hasIndex && wrapped.length > 0 ? 'index' : 'body';
      break;
    case 'script': {
      let baseNodes = wrapped;
      if (baseNodes.length === 0) {
        const row = getRowAtPath(curRoot, cursor.path);
        if (row && cursor.offset > 0) {
          const prev = row[cursor.offset - 1];
          if (prev.type === 'script') {
            // Merge onto existing script
            const nextRoot = updateRowAtPath(curRoot, cursor.path, (r) =>
              r.map((n, idx) => {
                if (idx !== cursor.offset - 1 || n.type !== 'script') return n;
                return {
                  ...n,
                  sub: spec.mode === 'sub' || spec.mode === 'both' ? n.sub ?? [] : n.sub,
                  sup: spec.mode === 'sup' || spec.mode === 'both' ? n.sup ?? [] : n.sup,
                };
              })
            );
            const targetSlot = spec.mode === 'sub' ? 'sub' : 'sup';
            return {
              root: nextRoot,
              cursor: { path: [...cursor.path, { nodeId: prev.id, slot: targetSlot }], offset: 0 },
              selection: null,
            };
          }
          const isValidPrev =
            !(prev.type === 'char' && ['+', '-', '=', '<', '>', ',', ';'].includes(prev.value));
          if (isValidPrev && prev.type !== 'nary' && prev.type !== 'limit') {
            baseNodes = [prev];
            curRoot = updateRowAtPath(curRoot, cursor.path, (r) => [
              ...r.slice(0, cursor.offset - 1),
              ...r.slice(cursor.offset),
            ]);
            cursor = { path: cursor.path, offset: cursor.offset - 1 };
          }
        }
      }
      newNode = {
        id: nextMathId('s'),
        type: 'script',
        base: baseNodes,
        ...(spec.mode === 'sub' || spec.mode === 'both' ? { sub: [] } : {}),
        ...(spec.mode === 'sup' || spec.mode === 'both' ? { sup: [] } : {}),
      };
      focusSlot =
        baseNodes.length === 0 ? 'base' : spec.mode === 'sub' ? 'sub' : 'sup';
      break;
    }
    case 'nary':
      newNode = {
        id: nextMathId('n'),
        type: 'nary',
        op: spec.op,
        ...(spec.withLimits ? { lower: [], upper: [] } : {}),
      };
      focusSlot = spec.withLimits ? 'lower' : null;
      break;
    case 'limit':
      newNode = {
        id: nextMathId('l'),
        type: 'limit',
        sub: [
          { id: nextMathId('c'), type: 'char', value: 'x' },
          { id: nextMathId('s'), type: 'symbol', display: '→', latex: '\\to' },
          { id: nextMathId('s'), type: 'symbol', display: '∞', latex: '\\infty' },
        ],
      };
      focusSlot = 'sub';
      break;
    case 'accent':
      newNode = { id: nextMathId('a'), type: 'accent', kind: spec.accent, body: wrapped };
      focusSlot = 'body';
      break;
    case 'delim': {
      const { left, right } = getDelimChars(spec.pair);
      newNode = { id: nextMathId('d'), type: 'delim', left, right, body: wrapped };
      focusSlot = 'body';
      break;
    }
    case 'matrix': {
      const safeR = Math.max(1, Math.min(6, spec.rows));
      const safeC =
        spec.env === 'cases' || spec.env === 'aligned'
          ? Math.max(1, Math.min(2, spec.cols))
          : Math.max(1, Math.min(6, spec.cols));
      const rows: MathRow[][] = [];
      for (let r = 0; r < safeR; r++) {
        const rowArr: MathRow[] = [];
        for (let c = 0; c < safeC; c++) {
          rowArr.push(r === 0 && c === 0 && wrapped.length > 0 ? wrapped : []);
        }
        rows.push(rowArr);
      }
      newNode = { id: nextMathId('m'), type: 'matrix', env: spec.env, rows };
      focusSlot = 'cell:0:0';
      break;
    }
    case 'func':
      newNode = { id: nextMathId('fn'), type: 'func', name: spec.name };
      focusSlot = null;
      break;
    case 'space':
      newNode = { id: nextMathId('p'), type: 'space', kind: spec.spaceKind };
      focusSlot = null;
      break;
    case 'text':
      newNode = { id: nextMathId('t'), type: 'text', body: wrapped };
      focusSlot = 'body';
      break;
  }

  const nextRoot = updateRowAtPath(curRoot, cursor.path, (r) => [
    ...r.slice(0, cursor.offset),
    newNode,
    ...r.slice(cursor.offset),
  ]);

  if (focusSlot) {
    const childRow = getChildSlotsForNode(newNode).find((c) => c.slot === focusSlot)?.row || [];
    return {
      root: nextRoot,
      cursor: {
        path: [...cursor.path, { nodeId: newNode.id, slot: focusSlot }],
        offset: childRow.length,
      },
      selection: null,
    };
  }

  return {
    root: nextRoot,
    cursor: { path: cursor.path, offset: cursor.offset + 1 },
    selection: null,
  };
}

/* ============================================================================
 * 5. CONTEXTUAL MATRIX OPERATIONS RIGHT ON CANVAS
 * ========================================================================== */

export interface ActiveMatrixContext {
  matrixPath: SlotPathSegment[];
  matrixNodeId: string;
  env: MatrixEnvKind;
  rowCount: number;
  colCount: number;
  activeRow: number;
  activeCol: number;
}

export function getActiveMatrixContext(root: MathRow, cursor: AstCursor): ActiveMatrixContext | null {
  for (let depth = cursor.path.length - 1; depth >= 0; depth--) {
    const seg = cursor.path[depth];
    const parentPath = cursor.path.slice(0, depth);
    const parentRow = getRowAtPath(root, parentPath);
    const node = parentRow?.find((n) => n.id === seg.nodeId);
    if (node && node.type === 'matrix') {
      const m = /^cell:(\d+):(\d+)$/.exec(seg.slot);
      return {
        matrixPath: parentPath,
        matrixNodeId: node.id,
        env: node.env,
        rowCount: node.rows.length,
        colCount: node.rows[0]?.length || 1,
        activeRow: m ? Number(m[1]) : 0,
        activeCol: m ? Number(m[2]) : 0,
      };
    }
  }
  return null;
}

export function mutateActiveMatrix(
  root: MathRow,
  cursor: AstCursor,
  ctx: ActiveMatrixContext,
  action: 'add-row' | 'del-row' | 'add-col' | 'del-col' | { env: MatrixEnvKind }
): EditResult {
  const nextRoot = updateRowAtPath(root, ctx.matrixPath, (r) =>
    r.map((n) => {
      if (n.id !== ctx.matrixNodeId || n.type !== 'matrix') return n;
      const curRows = n.rows;
      const colCount = curRows[0]?.length || 1;
      if (action === 'add-row' && curRows.length < 6) {
        const insertAt = Math.min(curRows.length, ctx.activeRow + 1);
        const newRow: MathRow[] = Array.from({ length: colCount }, () => []);
        const nextRows = [...curRows.slice(0, insertAt), newRow, ...curRows.slice(insertAt)];
        return { ...n, rows: nextRows };
      }
      if (action === 'del-row' && curRows.length > 1) {
        const nextRows = curRows.filter((_, idx) => idx !== ctx.activeRow);
        return { ...n, rows: nextRows };
      }
      const maxAllowedCols = n.env === 'cases' || n.env === 'aligned' ? 2 : 6;
      if (action === 'add-col' && colCount < maxAllowedCols) {
        const insertAt = Math.min(colCount, ctx.activeCol + 1);
        const nextRows = curRows.map((rowArr) => [
          ...rowArr.slice(0, insertAt),
          [],
          ...rowArr.slice(insertAt),
        ]);
        return { ...n, rows: nextRows };
      }
      if (action === 'del-col' && colCount > 1) {
        const nextRows = curRows.map((rowArr) => rowArr.filter((_, idx) => idx !== ctx.activeCol));
        return { ...n, rows: nextRows };
      }
      if (typeof action === 'object' && 'env' in action) {
        const nextEnv = action.env;
        const nextRows =
          nextEnv === 'cases' || nextEnv === 'aligned'
            ? curRows.map((rowArr) =>
                colCount === 1 ? [rowArr[0] || []] : [rowArr[0] || [], rowArr[1] || []]
              )
            : curRows;
        return { ...n, env: nextEnv, rows: nextRows };
      }
      return n;
    })
  );

  // Reposition cursor safely
  const maxAllowedCols = ctx.env === 'cases' || ctx.env === 'aligned' ? 2 : 6;
  let nextRowIdx = ctx.activeRow;
  let nextColIdx = ctx.activeCol;
  if (action === 'add-row' && ctx.rowCount < 6) nextRowIdx = ctx.activeRow + 1;
  else if (action === 'del-row') nextRowIdx = Math.max(0, Math.min(ctx.activeRow, ctx.rowCount - 2));
  else if (action === 'add-col' && ctx.colCount < maxAllowedCols) nextColIdx = ctx.activeCol + 1;
  else if (action === 'del-col')
    nextColIdx = Math.max(0, Math.min(ctx.activeCol, ctx.colCount - 2));
  else if (typeof action === 'object' && (action.env === 'cases' || action.env === 'aligned'))
    nextColIdx = Math.min(1, ctx.activeCol);

  const updatedCursor: AstCursor = {
    path: [
      ...ctx.matrixPath,
      { nodeId: ctx.matrixNodeId, slot: `cell:${nextRowIdx}:${nextColIdx}` },
    ],
    offset: 0,
  };
  return { root: nextRoot, cursor: clampCursor(nextRoot, updatedCursor), selection: null };
}

/* ============================================================================
 * 6. BREADCRUMB, EMPTY-SLOT JUMP & STRUCTURE EXIT HELPERS
 * ========================================================================== */

export interface BreadcrumbItem {
  label: string;
  cursor: AstCursor;
}

function describeNodeSlot(
  node: MathNode,
  slot: string,
  locale: 'pt' | 'en' = 'pt'
): { nodeLabel: string; slotLabel: string } {
  const en = locale === 'en';
  switch (node.type) {
    case 'frac':
      return {
        nodeLabel: node.binom ? (en ? 'Binomial' : 'Binómio') : en ? 'Fraction' : 'Fração',
        slotLabel: slot === 'num' ? (en ? 'Numerator' : 'Numerador') : en ? 'Denominator' : 'Denominador',
      };
    case 'sqrt':
      return {
        nodeLabel: node.hasIndex ? (en ? 'Nth Root' : 'Raiz n') : en ? 'Square Root' : 'Raiz Quadrada',
        slotLabel: slot === 'index' ? (en ? 'Index' : 'Índice') : en ? 'Radicand' : 'Radicando',
      };
    case 'script':
      return {
        nodeLabel: en ? 'Script' : 'Índice',
        slotLabel:
          slot === 'base'
            ? 'Base'
            : slot === 'sup'
            ? en
              ? 'Exponent'
              : 'Expoente'
            : en
            ? 'Subscript'
            : 'Subscrito',
      };
    case 'nary':
      return {
        nodeLabel: en ? 'Operator' : 'Operador',
        slotLabel:
          slot === 'lower' ? (en ? 'Lower limit' : 'Limite inferior') : en ? 'Upper limit' : 'Limite superior',
      };
    case 'limit':
      return { nodeLabel: en ? 'Limit' : 'Limite', slotLabel: en ? 'Approach' : 'Tendência' };
    case 'accent':
      return { nodeLabel: en ? 'Style / Accent' : 'Estilo / Acento', slotLabel: en ? 'Content' : 'Conteúdo' };
    case 'delim':
      return { nodeLabel: en ? 'Delimiter' : 'Delimitador', slotLabel: en ? 'Expression' : 'Expressão' };
    case 'matrix': {
      const m = /^cell:(\d+):(\d+)$/.exec(slot);
      const cellLabel = m
        ? `${en ? 'R' : 'L'}${Number(m[1]) + 1}·C${Number(m[2]) + 1}`
        : en
        ? 'Cell'
        : 'Célula';
      return {
        nodeLabel:
          node.env === 'cases'
            ? en
              ? 'System'
              : 'Sistema'
            : node.env === 'aligned'
            ? en
              ? 'Alignment'
              : 'Alinhamento'
            : en
            ? 'Matrix'
            : 'Matriz',
        slotLabel: cellLabel,
      };
    }
    case 'text':
      return { nodeLabel: en ? 'Text' : 'Texto', slotLabel: en ? 'Plain text' : 'Texto normal' };
    default:
      return { nodeLabel: en ? 'Block' : 'Bloco', slotLabel: slot };
  }
}

export function getCursorBreadcrumb(
  root: MathRow,
  rawCursor: AstCursor,
  locale: 'pt' | 'en' = 'pt'
): BreadcrumbItem[] {
  const cursor = clampCursor(root, rawCursor);
  const items: BreadcrumbItem[] = [
    { label: locale === 'en' ? 'Equation' : 'Equação', cursor: { path: [], offset: root.length } },
  ];

  let curRow = root;
  const accPath: SlotPathSegment[] = [];
  for (const seg of cursor.path) {
    const nodeIdx = curRow.findIndex((n) => n.id === seg.nodeId);
    if (nodeIdx === -1) break;
    const node = curRow[nodeIdx];
    const nextPath = [...accPath, seg];
    const slotRow = getChildSlotsForNode(node).find((s) => s.slot === seg.slot)?.row || [];
    const desc = describeNodeSlot(node, seg.slot, locale);
    items.push({
      label: `${desc.nodeLabel} › ${desc.slotLabel}`,
      cursor: { path: nextPath, offset: slotRow.length },
    });
    accPath.push(seg);
    curRow = slotRow;
  }

  return items;
}

export function findNextEmptySlotCursor(root: MathRow, rawCursor: AstCursor): AstCursor | null {
  const cursor = clampCursor(root, rawCursor);
  const allPaths = listAllSlotPaths(root);
  const emptyPaths = allPaths.filter((p) => {
    if (p.length === 0) return false;
    const row = getRowAtPath(root, p);
    return row !== null && row.length === 0;
  });
  if (emptyPaths.length === 0) return null;

  const curIdx = allPaths.findIndex((p) => pathsEqual(p, cursor.path));
  for (let step = 1; step <= allPaths.length; step++) {
    const candidate = allPaths[(Math.max(0, curIdx) + step) % allPaths.length];
    if (candidate.length === 0) continue;
    const row = getRowAtPath(root, candidate);
    if (row && row.length === 0) {
      return { path: candidate, offset: 0 };
    }
  }
  return { path: emptyPaths[0], offset: 0 };
}

export function exitCurrentStructure(root: MathRow, rawCursor: AstCursor): AstCursor {
  const cursor = clampCursor(root, rawCursor);
  if (cursor.path.length === 0) {
    return { path: [], offset: root.length };
  }
  const parentPath = cursor.path.slice(0, -1);
  const lastSeg = cursor.path[cursor.path.length - 1];
  const parentRow = getRowAtPath(root, parentPath);
  if (!parentRow) return { path: [], offset: root.length };
  const idx = parentRow.findIndex((n) => n.id === lastSeg.nodeId);
  if (idx === -1) return { path: parentPath, offset: parentRow.length };
  return { path: parentPath, offset: idx + 1 };
}

