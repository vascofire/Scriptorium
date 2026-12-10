import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Eraser,
  Redo2,
  Sparkles,
  Type,
  Undo2,
} from 'lucide-react';
import {
  MATH_SYMBOLS,
  type MatrixEnvKind,
  type StructureInsertSpec,
  type SymbolDef,
} from '../../utils/mathAst';

type GalleryKind =
  | 'frac'
  | 'script'
  | 'sqrt'
  | 'integral'
  | 'nary'
  | 'delim'
  | 'limit'
  | 'accent'
  | 'matrix'
  | 'symbols'
  | 'templates';

export interface AcademicFormulaTemplate {
  id: string;
  category: string;
  name: string;
  latex: string;
}

export const ACADEMIC_FORMULA_TEMPLATES: AcademicFormulaTemplate[] = [
  // Estatística & Econometria
  {
    id: 'mean',
    category: 'Estatística & Ciência',
    name: 'Média Aritmética',
    latex: '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i',
  },
  {
    id: 'stddev',
    category: 'Estatística & Ciência',
    name: 'Desvio Padrão Amostral',
    latex: 's = \\sqrt{\\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2}',
  },
  {
    id: 'bayes',
    category: 'Estatística & Ciência',
    name: 'Teorema de Bayes',
    latex: 'P(A|B) = \\frac{P(B|A)\\,P(A)}{P(B)}',
  },
  {
    id: 'ols',
    category: 'Estatística & Ciência',
    name: 'Regressão Linear',
    latex: '\\hat{y}_i = \\beta_0 + \\beta_1 x_i + \\varepsilon_i',
  },
  {
    id: 'normal',
    category: 'Estatística & Ciência',
    name: 'Distribuição Normal',
    latex: 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x - \\mu)^2}{2\\sigma^2}}',
  },
  // Cálculo & Análise
  {
    id: 'quadratic',
    category: 'Cálculo & Análise',
    name: 'Fórmula Resolvente',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
  },
  {
    id: 'derivative',
    category: 'Cálculo & Análise',
    name: 'Definição de Derivada',
    latex: "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}",
  },
  {
    id: 'integral-def',
    category: 'Cálculo & Análise',
    name: 'Teorema Fundamental',
    latex: '\\int_{a}^{b} f(x)\\,dx = F(b) - F(a)',
  },
  {
    id: 'taylor',
    category: 'Cálculo & Análise',
    name: 'Série de Taylor',
    latex: 'f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x-a)^n',
  },
  // Álgebra Linear & Sistemas
  {
    id: 'mat2',
    category: 'Álgebra Linear & Sistemas',
    name: 'Matriz 2×2',
    latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
  },
  {
    id: 'mat3',
    category: 'Álgebra Linear & Sistemas',
    name: 'Matriz Identidade 3×3',
    latex: 'I_3 = \\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{bmatrix}',
  },
  {
    id: 'cases',
    category: 'Álgebra Linear & Sistemas',
    name: 'Função por Partes',
    latex: 'f(x) = \\begin{cases} x^2 & \\text{se } x \\ge 0 \\\\ -x & \\text{se } x < 0 \\end{cases}',
  },
  // Física & Matemática Pura
  {
    id: 'newton',
    category: 'Física & Engenharia',
    name: 'Força Vetorial',
    latex: '\\vec{F} = m\\vec{a} = \\frac{d\\vec{p}}{dt}',
  },
  {
    id: 'schrodinger',
    category: 'Física & Engenharia',
    name: 'Schrödinger Estacionária',
    latex: '\\hat{H}\\psi = E\\psi',
  },
  {
    id: 'euler',
    category: 'Física & Engenharia',
    name: 'Identidade de Euler',
    latex: 'e^{i\\pi} + 1 = 0',
  },
  {
    id: 'binom',
    category: 'Física & Engenharia',
    name: 'Binómio de Newton',
    latex: '(a + b)^n = \\sum_{k=0}^{n} \\binom{n}{k} a^{n-k} b^k',
  },
];

const QUICK_SYMBOL_KEYS = [
  '+',
  '-',
  '\\pm',
  '\\times',
  '\\div',
  '\\cdot',
  '=',
  '\\neq',
  '\\leq',
  '\\geq',
  '\\approx',
  '\\to',
  '\\Rightarrow',
  '\\infty',
  '\\partial',
  '\\alpha',
  '\\beta',
  '\\theta',
  '\\pi',
  '\\sigma',
];

const QUICK_SYMBOLS: SymbolDef[] = QUICK_SYMBOL_KEYS.map((tex) =>
  MATH_SYMBOLS.find((s) => s.latex === tex)!
).filter(Boolean);

const SYMBOL_CATEGORIES: { id: SymbolDef['category']; label: string }[] = [
  { id: 'basic', label: 'Básicos' },
  { id: 'greek', label: 'Letras Gregas' },
  { id: 'relations', label: 'Relações & Setas' },
  { id: 'sets', label: 'Conjuntos & Lógica' },
  { id: 'stats', label: 'Física & Outros' },
];

interface EquationRibbonProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onInsertStructure: (spec: StructureInsertSpec) => void;
  onInsertSymbol: (sym: SymbolDef) => void;
  onInsertPresetLatex: (latex: string) => void;
}

export const EquationRibbon: React.FC<EquationRibbonProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
  onInsertStructure,
  onInsertSymbol,
  onInsertPresetLatex,
}) => {
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const [openGallery, setOpenGallery] = useState<GalleryKind | null>(null);
  const [symbolTab, setSymbolTab] = useState<SymbolDef['category']>('greek');
  const [matrixHover, setMatrixHover] = useState<{ r: number; c: number }>({ r: 2, c: 2 });
  const [matrixEnv, setMatrixEnv] = useState<MatrixEnvKind>('pmatrix');

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (ribbonRef.current && !ribbonRef.current.contains(e.target as Node)) {
        setOpenGallery(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openGallery) {
        e.stopPropagation();
        setOpenGallery(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openGallery]);

  const toggleGallery = (kind: GalleryKind) => {
    setOpenGallery((cur) => (cur === kind ? null : kind));
  };

  const pickStructure = (spec: StructureInsertSpec) => {
    onInsertStructure(spec);
    setOpenGallery(null);
  };

  const pickTemplate = (latex: string) => {
    onInsertPresetLatex(latex);
    setOpenGallery(null);
  };

  const structureButtons: {
    id: Exclude<GalleryKind, 'symbols' | 'templates'>;
    label: string;
    glyph: React.ReactNode;
    title: string;
  }[] = [
    {
      id: 'frac',
      label: 'Fração',
      title: 'Inserir fração ou coeficiente binomial',
      glyph: (
        <span className="inline-flex flex-col items-center leading-none text-[11px] font-serif">
          <span className="italic">a</span>
          <span className="w-3 h-[1px] bg-current my-[1px]" />
          <span className="italic">b</span>
        </span>
      ),
    },
    {
      id: 'script',
      label: 'Índices',
      title: 'Inserir expoente, subscrito ou ambos',
      glyph: (
        <span className="font-serif text-sm leading-none">
          <span className="italic">x</span>
          <sup className="text-[9px] italic">n</sup>
        </span>
      ),
    },
    {
      id: 'sqrt',
      label: 'Radical',
      title: 'Inserir raiz quadrada ou raiz de índice n',
      glyph: <span className="font-serif text-sm leading-none">√x</span>,
    },
    {
      id: 'integral',
      label: 'Integral',
      title: 'Inserir integral definida, indefinida, dupla ou fechada',
      glyph: <span className="font-serif text-base leading-none">∫</span>,
    },
    {
      id: 'nary',
      label: 'Somatório',
      title: 'Inserir somatório, produtório, união ou interseção',
      glyph: <span className="font-serif text-sm leading-none">∑</span>,
    },
    {
      id: 'delim',
      label: 'Chavetas',
      title: 'Inserir parênteses, retos, módulo, norma ou chavetas',
      glyph: <span className="font-serif text-sm leading-none">( x )</span>,
    },
    {
      id: 'limit',
      label: 'Limites',
      title: 'Inserir limite, seno, cosseno, logaritmo ou exponencial',
      glyph: <span className="font-serif text-xs leading-none">lim</span>,
    },
    {
      id: 'accent',
      label: 'Acentos',
      title: 'Inserir barra (média), chapéu (estimador), vetor ou til',
      glyph: <span className="font-serif text-sm leading-none">x̄</span>,
    },
    {
      id: 'matrix',
      label: 'Matriz',
      title: 'Inserir matriz M×N, determinante ou sistema em chaveta',
      glyph: <span className="font-mono text-xs leading-none">[M]</span>,
    },
  ];

  const groupedTemplates = ACADEMIC_FORMULA_TEMPLATES.reduce<Record<string, AcademicFormulaTemplate[]>>(
    (acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    },
    {}
  );

  return (
    <div
      ref={ribbonRef}
      className="relative border-b select-none"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Row 1: Word-style Structures Ribbon + History/Templates */}
      <div className="px-3 sm:px-4 pt-2.5 pb-2 flex items-center justify-between gap-2 flex-wrap lg:flex-nowrap">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 max-w-full">
          {structureButtons.map((btn) => {
            const active = openGallery === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                title={btn.title}
                aria-expanded={active}
                aria-label={btn.label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleGallery(btn.id)}
                className="flex flex-col items-center justify-center min-w-[50px] h-[44px] px-1.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors shrink-0"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
                }}
              >
                <div className="h-[18px] flex items-center justify-center">{btn.glyph}</div>
                <span className="flex items-center gap-0.5 leading-tight whitespace-nowrap">
                  {btn.label}
                  <ChevronDown className="w-2.5 h-2.5 opacity-60" />
                </span>
              </button>
            );
          })}

          <button
            type="button"
            title="Inserir bloco de texto normal dentro da fórmula (\text{...})"
            aria-label="Texto normal"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pickStructure({ kind: 'text' })}
            className="flex flex-col items-center justify-center min-w-[48px] h-[44px] px-1.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors shrink-0 hover:border-[var(--accent-ink)]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          >
            <Type className="w-3.5 h-3.5 mb-0.5" />
            <span className="leading-tight whitespace-nowrap">Texto</span>
          </button>
        </div>

        {/* Right Utilities: Templates, Undo/Redo, Clear */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-expanded={openGallery === 'templates'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggleGallery('templates')}
            className="px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            style={{
              backgroundColor: openGallery === 'templates' ? 'var(--accent-ink)' : 'var(--bg-surface)',
              borderColor: openGallery === 'templates' ? 'var(--accent-ink)' : 'var(--border-hairline)',
              color: openGallery === 'templates' ? '#FFFFFF' : 'var(--text-ink)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Modelos</span>
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>

          <div
            className="flex items-center rounded-md border overflow-hidden"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          >
            <button
              type="button"
              disabled={!canUndo}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onUndo}
              title="Desfazer (Ctrl+Z)"
              aria-label="Desfazer edição da equação"
              className="p-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[var(--bg-elevated)]"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onRedo}
              title="Refazer (Ctrl+Y)"
              aria-label="Refazer edição da equação"
              className="p-1.5 border-l cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[var(--bg-elevated)]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClear}
            title="Limpar equação para começar do zero"
            aria-label="Limpar equação"
            className="px-2 py-1.5 rounded-md border text-xs cursor-pointer flex items-center gap-1 hover:border-[var(--accent-ink)] whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Limpar</span>
          </button>
        </div>
      </div>

      {/* Row 2: Quick Symbols Strip + Expandable Full Catalog */}
      <div
        className="px-3 sm:px-4 py-1.5 border-t flex items-center gap-1.5 overflow-x-auto"
        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
      >
        <span className="text-[11px] font-medium text-[var(--text-subtle)] shrink-0 mr-0.5">
          Símbolos:
        </span>
        <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto">
          {QUICK_SYMBOLS.map((sym) => (
            <button
              key={sym.latex}
              type="button"
              title={`${sym.title} (${sym.latex})`}
              aria-label={`Inserir símbolo ${sym.title}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onInsertSymbol(sym)}
              className="w-7 h-7 rounded border text-sm font-serif flex items-center justify-center shrink-0 cursor-pointer hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              {sym.display}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-expanded={openGallery === 'symbols'}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggleGallery('symbols')}
          className="px-2.5 py-1 rounded border text-[11px] font-medium shrink-0 cursor-pointer flex items-center gap-1 whitespace-nowrap"
          style={{
            backgroundColor: openGallery === 'symbols' ? 'var(--accent-ink)' : 'var(--bg-elevated)',
            borderColor: openGallery === 'symbols' ? 'var(--accent-ink)' : 'var(--border-hairline)',
            color: openGallery === 'symbols' ? '#FFFFFF' : 'var(--text-ink)',
          }}
        >
          <span>Mais símbolos</span>
          <ChevronDown className="w-3 h-3" />
        </button>
      </div>

      {/* Floating Popover Drawers */}
      {openGallery && (
        <div
          className="absolute left-3 right-3 sm:left-4 sm:right-auto top-full mt-1 z-30 rounded-lg border shadow-xl p-3 max-w-[min(660px,calc(100vw-1.5rem))] max-h-[60vh] overflow-y-auto"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-ink)',
          }}
        >
          {openGallery === 'frac' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Frações e Combinatória
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'frac' })}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif text-center mb-1">
                    <span className="inline-flex flex-col items-center leading-none">
                      <span>a</span>
                      <span className="w-5 h-[1px] bg-current my-0.5" />
                      <span>b</span>
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-center">Fração Empilhada</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'binom' })}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif text-center mb-1">( n / k )</div>
                  <div className="text-[11px] font-medium text-center">Binomial</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickTemplate('\\frac{dy}{dx}')}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif text-center mb-1">dy / dx</div>
                  <div className="text-[11px] font-medium text-center">Derivada</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickTemplate('\\frac{\\partial f}{\\partial x}')}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif text-center mb-1">∂f / ∂x</div>
                  <div className="text-[11px] font-medium text-center">Derivada Parcial</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'script' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Expoentes e Subscritos (Atalhos: ^ e _)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'script', mode: 'sup' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">
                    x<sup className="text-xs">n</sup>
                  </div>
                  <div className="text-[11px] font-medium">Sobrescrito (^)</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'script', mode: 'sub' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">
                    x<sub className="text-xs">i</sub>
                  </div>
                  <div className="text-[11px] font-medium">Subscrito (_)</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'script', mode: 'both' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">
                    x<sub className="text-xs">i</sub>
                    <sup className="text-xs">n</sup>
                  </div>
                  <div className="text-[11px] font-medium">Ambos (xᵢⁿ)</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'sqrt' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">Radicais</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'sqrt', hasIndex: false })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">√⬚</div>
                  <div className="text-[11px] font-medium">Raiz Quadrada</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'sqrt', hasIndex: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">ⁿ√⬚</div>
                  <div className="text-[11px] font-medium">Raiz de Índice n</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'integral' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">Integrais</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'int', withLimits: false })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">∫</div>
                  <div className="text-[11px] font-medium">Integral Simples</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'int', withLimits: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">∫ₐᵇ</div>
                  <div className="text-[11px] font-medium">Integral Definida</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'iint', withLimits: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">∬</div>
                  <div className="text-[11px] font-medium">Integral Dupla</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'oint', withLimits: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">∮</div>
                  <div className="text-[11px] font-medium">Integral de Contorno</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'nary' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Operadores Grandes (N-ários)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'sum', withLimits: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">∑</div>
                  <div className="text-[11px] font-medium">Somatório com Limites</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'prod', withLimits: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">∏</div>
                  <div className="text-[11px] font-medium">Produtório com Limites</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'sum', withLimits: false })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">∑</div>
                  <div className="text-[11px] font-medium">Somatório Simples</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'bigcup', withLimits: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">⋃</div>
                  <div className="text-[11px] font-medium">União Indexada</div>
                </button>
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'nary', op: 'bigcap', withLimits: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-lg font-serif mb-0.5">⋂</div>
                  <div className="text-[11px] font-medium">Interseção Indexada</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'delim' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Delimitadores Adaptáveis & Sistemas por Partes
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['paren', '( ⬚ )', 'Parênteses'],
                    ['bracket', '[ ⬚ ]', 'Colchetes / Retos'],
                    ['brace', '{ ⬚ }', 'Chavetas / Conjunto'],
                    ['abs', '| ⬚ |', 'Valor Absoluto'],
                    ['norm', '‖ ⬚ ‖', 'Norma'],
                    ['angle', '⟨ ⬚ ⟩', 'Produto Interno'],
                    ['eval', '⬚ |', 'Barra de Avaliação'],
                  ] as const
                ).map(([pair, glyph, label]) => (
                  <button
                    key={pair}
                    type="button"
                    onClick={() => pickStructure({ kind: 'delim', pair })}
                    className="p-2 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="text-sm font-serif mb-0.5">{glyph}</div>
                    <div className="text-[11px] font-medium">{label}</div>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 2, cols: 2 })}
                  className="p-2 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-sm font-serif mb-0.5">{'{ casos'}</div>
                  <div className="text-[11px] font-medium">Sistema (Cases)</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'limit' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Limites e Funções Padrão
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => pickStructure({ kind: 'limit' })}
                  className="px-3 py-1.5 rounded border font-serif text-xs font-semibold hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                >
                  lim (x → ∞)
                </button>
                {['sin', 'cos', 'tan', 'arcsin', 'arccos', 'arctan', 'ln', 'log', 'exp', 'max', 'min', 'det'].map(
                  (fn) => (
                    <button
                      key={fn}
                      type="button"
                      onClick={() => pickStructure({ kind: 'func', name: fn })}
                      className="px-2.5 py-1.5 rounded border font-serif text-xs hover:border-[var(--accent-ink)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                    >
                      {fn}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {openGallery === 'accent' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Acentos, Médias & Vetores
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['bar', 'x̄', 'Barra / Média'],
                    ['hat', 'x̂', 'Chapéu / Estimador'],
                    ['vec', 'v⃗', 'Vetor'],
                    ['tilde', 'x̃', 'Til'],
                    ['dot', 'ẋ', 'Derivada 1 ponto'],
                    ['ddot', 'ẍ', 'Derivada 2 pontos'],
                    ['overline', 'AB̅', 'Segmento / Conjugado'],
                    ['underline', 'x̲', 'Sublinhado'],
                  ] as const
                ).map(([accent, glyph, label]) => (
                  <button
                    key={accent}
                    type="button"
                    onClick={() => pickStructure({ kind: 'accent', accent })}
                    className="p-2 rounded border text-center hover:border-[var(--accent-ink)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="text-base font-serif mb-0.5">{glyph}</div>
                    <div className="text-[11px] font-medium">{label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {openGallery === 'matrix' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--text-subtle)]">
                  Escolher Dimensão da Matriz ({matrixHover.r} × {matrixHover.c})
                </span>
                <select
                  value={matrixEnv}
                  onChange={(e) => setMatrixEnv(e.target.value as MatrixEnvKind)}
                  aria-label="Tipo de delimitador da matriz"
                  className="px-2 py-1 rounded border text-xs"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                >
                  <option value="pmatrix">( Parênteses )</option>
                  <option value="bmatrix">[ Retos ]</option>
                  <option value="vmatrix">| Determinante |</option>
                  <option value="Bmatrix">{'{ Chavetas }'}</option>
                  <option value="matrix">Sem delimitadores</option>
                </select>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {/* Word-style interactive 5x5 grid picker */}
                <div>
                  <div className="grid grid-cols-5 gap-1 p-1.5 rounded border" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                    {Array.from({ length: 5 }, (_, rIdx) =>
                      Array.from({ length: 5 }, (_, cIdx) => {
                        const r = rIdx + 1;
                        const c = cIdx + 1;
                        const active = r <= matrixHover.r && c <= matrixHover.c;
                        return (
                          <button
                            key={`${r}-${c}`}
                            type="button"
                            aria-label={`Inserir matriz ${r} por ${c}`}
                            onMouseEnter={() => setMatrixHover({ r, c })}
                            onClick={() =>
                              pickStructure({ kind: 'matrix', env: matrixEnv, rows: r, cols: c })
                            }
                            className="w-6 h-6 rounded border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                            }}
                          />
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Quick Presets + Cases */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'matrix', env: matrixEnv, rows: 2, cols: 2 })}
                    className="px-2.5 py-1.5 rounded border text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    Matriz 2×2
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'matrix', env: matrixEnv, rows: 3, cols: 3 })}
                    className="px-2.5 py-1.5 rounded border text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    Matriz 3×3
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'matrix', env: matrixEnv, rows: 3, cols: 1 })}
                    className="px-2.5 py-1.5 rounded border text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    Vetor Coluna 3×1
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 2, cols: 2 })}
                    className="px-2.5 py-1.5 rounded border text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {'{ Sistema (Cases)'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {openGallery === 'symbols' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1 border-b pb-2" style={{ borderColor: 'var(--border-hairline)' }}>
                {SYMBOL_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSymbolTab(cat.id)}
                    className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: symbolTab === cat.id ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                      color: symbolTab === cat.id ? '#FFFFFF' : 'var(--text-ink)',
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-7 sm:grid-cols-10 gap-1.5">
                {MATH_SYMBOLS.filter((s) => s.category === symbolTab).map((sym) => (
                  <button
                    key={sym.latex}
                    type="button"
                    title={`${sym.title} (${sym.latex})`}
                    aria-label={sym.title}
                    onClick={() => {
                      onInsertSymbol(sym);
                      setOpenGallery(null);
                    }}
                    className="h-8 rounded border font-serif text-base flex items-center justify-center cursor-pointer hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    {sym.display}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openGallery === 'templates' && (
            <div className="space-y-3">
              {Object.entries(groupedTemplates).map(([cat, items]) => (
                <div key={cat}>
                  <div className="text-[11px] font-semibold text-[var(--text-subtle)] mb-1.5">
                    {cat}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {items.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => pickTemplate(tpl.latex)}
                        className="p-2 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer transition-colors"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="text-xs font-semibold truncate">{tpl.name}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate mt-0.5">
                          {tpl.latex}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
