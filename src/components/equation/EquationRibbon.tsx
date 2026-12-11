import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Eraser,
  Pin,
  PinOff,
  Redo2,
  Search,
  Sparkles,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import {
  MATH_SYMBOLS,
  parseLatexToAst,
  type MathRow,
  type MatrixEnvKind,
  type StructureInsertSpec,
  type SymbolDef,
} from '../../utils/mathAst';
import { MathAstRenderer } from './MathAstRenderer';

type GalleryKind =
  | 'frac'
  | 'script'
  | 'sqrt'
  | 'integral'
  | 'nary'
  | 'delim'
  | 'limit'
  | 'accent'
  | 'systems'
  | 'matrix'
  | 'space'
  | 'symbols'
  | 'templates';

export interface AcademicFormulaTemplate {
  id: string;
  category: string;
  name: string;
  latex: string;
}

export const ACADEMIC_FORMULA_TEMPLATES: AcademicFormulaTemplate[] = [
  // Sistemas de Equações (Caderno)
  {
    id: 'sys-2x2',
    category: 'Sistemas de Equações (Caderno)',
    name: 'Sistema Linear 2×2',
    latex: '\\begin{cases} 2x + y = 5 \\\\ x - 3y = -1 \\end{cases}',
  },
  {
    id: 'sys-3x3',
    category: 'Sistemas de Equações (Caderno)',
    name: 'Sistema Linear 3×3',
    latex: '\\begin{cases} x + y + z = 6 \\\\ 2x - y + z = 3 \\\\ x + 2y - z = 2 \\end{cases}',
  },
  {
    id: 'sys-frac',
    category: 'Sistemas de Equações (Caderno)',
    name: 'Sistema com Frações',
    latex: '\\begin{cases} \\frac{x}{2} + \\frac{y}{3} = 4 \\\\ x - y = 2 \\end{cases}',
  },
  {
    id: 'sys-quad',
    category: 'Sistemas de Equações (Caderno)',
    name: 'Linear e Quadrática',
    latex: '\\begin{cases} y = x^2 - 1 \\\\ y = x + 1 \\end{cases}',
  },
  {
    id: 'sys-ineq',
    category: 'Sistemas de Equações (Caderno)',
    name: 'Sistema de Inequações',
    latex: '\\begin{cases} 2x - 4 > 0 \\\\ x + 1 \\leq 7 \\end{cases}',
  },
  {
    id: 'sys-equiv',
    category: 'Sistemas de Equações (Caderno)',
    name: 'Resolução Equivalente',
    latex: '\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases} \\Leftrightarrow \\begin{cases} 2x = 6 \\\\ y = 5 - x \\end{cases}',
  },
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
  {
    id: 'chi2',
    category: 'Estatística & Ciência',
    name: 'Estatística Qui-Quadrado',
    latex: '\\chi^2 = \\sum_{i=1}^{k} \\frac{(O_i - E_i)^2}{E_i}',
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
    latex: 'f(x) = \\begin{cases} x^2 & \\text{se } x \\geq 0 \\\\ -x & \\text{se } x < 0 \\end{cases}',
  },
  {
    id: 'aligned-system',
    category: 'Álgebra Linear & Sistemas',
    name: 'Equações Alinhadas',
    latex: '\\begin{aligned} 2x + y &= 5 \\\\ x - 3y &= -1 \\end{aligned}',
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
  '\\lambda',
  '\\pi',
  '\\sigma',
  '\\Delta',
  '\\in',
  '\\mathbb{R}',
];

const QUICK_SYMBOLS: SymbolDef[] = QUICK_SYMBOL_KEYS.map((tex) =>
  MATH_SYMBOLS.find((s) => s.latex === tex)!
).filter(Boolean);

const SYMBOL_CATEGORIES: { id: 'all' | SymbolDef['category']; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'basic', label: 'Básicos' },
  { id: 'greek', label: 'Letras Gregas' },
  { id: 'relations', label: 'Relações & Setas' },
  { id: 'sets', label: 'Conjuntos & Lógica' },
  { id: 'stats', label: 'Física & Geometria' },
];

interface EquationRibbonProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onInsertStructure: (spec: StructureInsertSpec) => void;
  onInsertSymbol: (sym: SymbolDef) => void;
  onInsertFragmentLatex: (latex: string) => void;
  onInsertPresetLatex: (latex: string) => void;
}

const MiniFrac: React.FC<{ num: React.ReactNode; den: React.ReactNode }> = ({ num, den }) => (
  <span className="inline-flex flex-col items-center leading-none font-serif text-[13px]">
    <span className="px-1">{num}</span>
    <span className="w-full min-w-[18px] h-[1.2px] bg-current my-[2px]" />
    <span className="px-1">{den}</span>
  </span>
);

export const EquationRibbon: React.FC<EquationRibbonProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
  onInsertStructure,
  onInsertSymbol,
  onInsertFragmentLatex,
  onInsertPresetLatex,
}) => {
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const [openGallery, setOpenGallery] = useState<GalleryKind | null>(null);
  const [symbolTab, setSymbolTab] = useState<'all' | SymbolDef['category']>('all');
  const [symbolQuery, setSymbolQuery] = useState('');
  const [keepSymbolsOpen, setKeepSymbolsOpen] = useState(true);
  const [templateQuery, setTemplateQuery] = useState('');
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

  const pickFragment = (latex: string) => {
    onInsertFragmentLatex(latex);
    setOpenGallery(null);
  };

  const pickTemplate = (latex: string) => {
    onInsertPresetLatex(latex);
    setOpenGallery(null);
  };

  const filteredSymbols = useMemo(() => {
    const q = symbolQuery.trim().toLowerCase();
    return MATH_SYMBOLS.filter((sym) => {
      if (symbolTab !== 'all' && sym.category !== symbolTab) return false;
      if (!q) return true;
      const hay = `${sym.title} ${sym.latex} ${sym.display} ${sym.keywords || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [symbolTab, symbolQuery]);

  const groupedTemplates = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    return ACADEMIC_FORMULA_TEMPLATES.reduce<Record<string, AcademicFormulaTemplate[]>>(
      (acc, item) => {
        if (q) {
          const hay = `${item.name} ${item.category} ${item.latex}`.toLowerCase();
          if (!hay.includes(q)) return acc;
        }
        if (!acc[item.category]) acc[item.category] = [];
        acc[item.category].push(item);
        return acc;
      },
      {}
    );
  }, [templateQuery]);

  const parsedTemplateAsts = useMemo(() => {
    const map = new Map<string, MathRow>();
    for (const tpl of ACADEMIC_FORMULA_TEMPLATES) {
      map.set(tpl.id, parseLatexToAst(tpl.latex));
    }
    return map;
  }, []);

  const structureButtons: {
    id: Exclude<GalleryKind, 'symbols' | 'templates'>;
    label: string;
    glyph: React.ReactNode;
    title: string;
  }[] = [
    {
      id: 'frac',
      label: 'Fração',
      title: 'Inserir fração, binomial ou derivada',
      glyph: (
        <span className="inline-flex flex-col items-center leading-none text-[11px] font-serif">
          <span className="italic">a</span>
          <span className="w-3.5 h-[1px] bg-current my-[1px]" />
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
      title: 'Inserir raiz quadrada, cúbica ou de índice n',
      glyph: <span className="font-serif text-sm leading-none">√x</span>,
    },
    {
      id: 'integral',
      label: 'Integral',
      title: 'Inserir integral simples, definida, dupla, tripla ou fechada',
      glyph: <span className="font-serif text-base leading-none">∫</span>,
    },
    {
      id: 'nary',
      label: 'Operador',
      title: 'Inserir somatório, produtório, coprodutório, união ou lógica',
      glyph: <span className="font-serif text-sm leading-none">∑</span>,
    },
    {
      id: 'delim',
      label: 'Chavetas',
      title: 'Inserir parênteses, retos, módulo, norma, piso/teto ou casos',
      glyph: <span className="font-serif text-sm leading-none">( x )</span>,
    },
    {
      id: 'limit',
      label: 'Funções',
      title: 'Inserir limites, trigonometria, logaritmos e operadores',
      glyph: <span className="font-serif text-xs leading-none">lim</span>,
    },
    {
      id: 'accent',
      label: 'Acentos',
      title: 'Inserir barra, chapéu, vetor, chave horizontal, negrito ou caligráfico',
      glyph: <span className="font-serif text-sm leading-none">x̄</span>,
    },
    {
      id: 'systems',
      label: 'Sistemas',
      title: 'Inserir sistema de equações estilo caderno, ramos ou alinhamentos',
      glyph: (
        <span className="font-serif text-sm leading-none flex items-center">
          <span className="text-base">{'{'}</span>
          <span className="text-[9px] leading-none flex flex-col ml-0.5">
            <span>x+y</span>
            <span>x−y</span>
          </span>
        </span>
      ),
    },
    {
      id: 'matrix',
      label: 'Matriz',
      title: 'Inserir matriz M×N ou determinante',
      glyph: <span className="font-mono text-xs leading-none">[M]</span>,
    },
    {
      id: 'space',
      label: 'Espaço',
      title: 'Inserir espaços horizontais (Espaço, fino, médio, tabulação)',
      glyph: <span className="font-mono text-xs leading-none">␣</span>,
    },
  ];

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
      <div className="px-3 sm:px-4 pt-2 pb-1.5 flex items-center justify-between gap-2 flex-wrap lg:flex-nowrap">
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
                className="flex flex-col items-center justify-center min-w-[50px] h-[42px] px-1.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors shrink-0 hover:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
                }}
              >
                <div className="h-[17px] flex items-center justify-center">{btn.glyph}</div>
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
            className="flex flex-col items-center justify-center min-w-[46px] h-[42px] px-1.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors shrink-0 hover:border-[var(--accent-ink)]"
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
              onClick={() => {
                setOpenGallery(null);
                onUndo();
              }}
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
              onClick={() => {
                setOpenGallery(null);
                onRedo();
              }}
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
            onClick={() => {
              setOpenGallery(null);
              onClear();
            }}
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

      {/* Row 2: Quick Symbols Strip + Expandable Searchable Catalog */}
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
          <span>Mais símbolos ({MATH_SYMBOLS.length})</span>
          <ChevronDown className="w-3 h-3" />
        </button>
      </div>

      {/* Floating Popover Drawers */}
      {openGallery && (
        <div
          className={`absolute left-3 right-3 sm:left-4 sm:right-auto top-full mt-1 z-30 rounded-lg border shadow-xl p-3 w-auto max-h-[min(390px,48vh)] overflow-y-auto ${
            openGallery === 'symbols' || openGallery === 'templates'
              ? 'sm:w-[min(860px,calc(100%-2rem))]'
              : 'sm:w-[min(700px,calc(100%-2rem))]'
          }`}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-ink)',
          }}
        >
          {openGallery === 'frac' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Frações, Combinatória e Derivadas
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'frac' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex flex-col items-center justify-center gap-1"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <MiniFrac num={<span className="italic">⬚</span>} den={<span className="italic">⬚</span>} />
                  <div className="text-[11px] font-medium">Fração Empilhada</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'binom' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex flex-col items-center justify-center gap-1"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="inline-flex items-center font-serif text-sm">
                    <span className="text-lg font-light mr-0.5">(</span>
                    <span className="inline-flex flex-col items-center leading-none text-xs">
                      <span className="italic">n</span>
                      <span className="italic mt-0.5">k</span>
                    </span>
                    <span className="text-lg font-light ml-0.5">)</span>
                  </div>
                  <div className="text-[11px] font-medium">Coeficiente Binomial</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('\\frac{dy}{dx}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex flex-col items-center justify-center gap-1"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <MiniFrac num={<span className="italic">dy</span>} den={<span className="italic">dx</span>} />
                  <div className="text-[11px] font-medium">Derivada dy/dx</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('\\frac{d^2 y}{dx^2}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex flex-col items-center justify-center gap-1"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <MiniFrac
                    num={
                      <span className="italic">
                        d<sup>2</sup>y
                      </span>
                    }
                    den={
                      <span className="italic">
                        dx<sup>2</sup>
                      </span>
                    }
                  />
                  <div className="text-[11px] font-medium">2.ª Derivada</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('\\frac{\\partial f}{\\partial x}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex flex-col items-center justify-center gap-1"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <MiniFrac num={<span>∂f</span>} den={<span>∂x</span>} />
                  <div className="text-[11px] font-medium">Derivada Parcial</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('\\frac{\\Delta y}{\\Delta x}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex flex-col items-center justify-center gap-1"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <MiniFrac num={<span>Δy</span>} den={<span>Δx</span>} />
                  <div className="text-[11px] font-medium">Taxa de Variação</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'script' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Expoentes e Subscritos (Atalhos no teclado: ^ e _)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'script', mode: 'sup' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">
                    ⬚<sup className="text-xs">⬚</sup>
                  </div>
                  <div className="text-[11px] font-medium">Sobrescrito (^)</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'script', mode: 'sub' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">
                    ⬚<sub className="text-xs">⬚</sub>
                  </div>
                  <div className="text-[11px] font-medium">Subscrito (_)</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'script', mode: 'both' })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">
                    ⬚<sub className="text-xs">i</sub>
                    <sup className="text-xs">n</sup>
                  </div>
                  <div className="text-[11px] font-medium">Subscrito + Expoente</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('x^2')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif italic mb-1">
                    x<sup>2</sup>
                  </div>
                  <div className="text-[11px] font-medium">Quadrado (x²)</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('x^{-1}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif italic mb-1">
                    x<sup>−1</sup>
                  </div>
                  <div className="text-[11px] font-medium">Inverso (x⁻¹)</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('e^{x}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif italic mb-1">
                    e<sup>x</sup>
                  </div>
                  <div className="text-[11px] font-medium">Exponencial (eˣ)</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'sqrt' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">Radicais</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'sqrt', hasIndex: false })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">√⬚</div>
                  <div className="text-[11px] font-medium">Raiz Quadrada</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('\\sqrt[3]{x}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">∛x</div>
                  <div className="text-[11px] font-medium">Raiz Cúbica</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'sqrt', hasIndex: true })}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-base font-serif mb-1">ⁿ√⬚</div>
                  <div className="text-[11px] font-medium">Raiz de Índice n</div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('\\sqrt{a^2 + b^2}')}
                  className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-sm font-serif mb-1">√(a²+b²)</div>
                  <div className="text-[11px] font-medium">Norma / Pitágoras</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'integral' && (
            <div className="space-y-3">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">Integrais</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    ['int', false, '∫', 'Integral Simples'],
                    ['int', true, '∫ₐᵇ', 'Integral Definida'],
                    ['iint', true, '∬', 'Integral Dupla'],
                    ['iiint', true, '∭', 'Integral Tripla'],
                    ['oint', true, '∮', 'Integral de Contorno'],
                    ['oiint', true, '∯', 'Superfície Fechada'],
                  ] as const
                ).map(([op, withLimits, glyph, lbl]) => (
                  <button
                    key={`${op}-${withLimits}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'nary', op, withLimits })}
                    className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="text-lg font-serif mb-0.5">{glyph}</div>
                    <div className="text-[11px] font-medium">{lbl}</div>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <span className="text-[11px] text-[var(--text-subtle)] mr-1">Diferenciais rápidos:</span>
                {['dx', 'dy', 'dz', 'dt', 'd\\theta', 'dV'].map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickFragment(diff)}
                    className="px-2 py-0.5 rounded border font-serif italic text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {diff === 'd\\theta' ? 'dθ' : diff}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openGallery === 'nary' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Operadores Grandes (N-ários)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    ['sum', true, '∑', 'Somatório com Limites'],
                    ['sum', false, '∑', 'Somatório Simples'],
                    ['prod', true, '∏', 'Produtório com Limites'],
                    ['coprod', true, '∐', 'Coprodutório'],
                    ['bigcup', true, '⋃', 'União Indexada'],
                    ['bigcap', true, '⋂', 'Interseção Indexada'],
                    ['bigvee', true, '⋁', 'Disjunção Grande'],
                    ['bigwedge', true, '⋀', 'Conjunção Grande'],
                    ['bigoplus', true, '⨁', 'Soma Direta Grande'],
                  ] as const
                ).map(([op, withLimits, glyph, lbl]) => (
                  <button
                    key={`${op}-${withLimits}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'nary', op, withLimits })}
                    className="p-2.5 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="text-lg font-serif mb-0.5">
                      {glyph}
                      {withLimits && <sub className="text-[10px]">i=1</sub>}
                    </div>
                    <div className="text-[11px] font-medium">{lbl}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {openGallery === 'delim' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Delimitadores Adaptáveis & Sistemas por Partes
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(
                  [
                    ['paren', '( ⬚ )', 'Parênteses'],
                    ['bracket', '[ ⬚ ]', 'Colchetes / Retos'],
                    ['brace', '{ ⬚ }', 'Chavetas'],
                    ['abs', '| ⬚ |', 'Valor Absoluto'],
                    ['norm', '‖ ⬚ ‖', 'Norma'],
                    ['angle', '⟨ ⬚ ⟩', 'Produto Interno'],
                    ['floor', '⌊ ⬚ ⌋', 'Piso (Floor)'],
                    ['ceil', '⌈ ⬚ ⌉', 'Teto (Ceil)'],
                    ['eval', '⬚ |', 'Avaliação'],
                  ] as const
                ).map(([pair, glyph, label]) => (
                  <button
                    key={pair}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'delim', pair })}
                    className="p-2 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="text-sm font-serif mb-0.5">{glyph}</div>
                    <div className="text-[11px] font-medium">{label}</div>
                  </button>
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 2, cols: 1 })}
                  className="p-2 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="text-sm font-serif mb-0.5">{'{ Eq.'}</div>
                  <div className="text-[11px] font-medium">Sistema de Equações</div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'limit' && (
            <div className="space-y-3">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Limites e Funções Padrão
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'limit' })}
                  className="px-3 py-1.5 rounded border font-serif text-xs font-semibold hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  lim (x → ∞)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickFragment('\\lim_{x \\to 0}')}
                  className="px-2.5 py-1.5 rounded border font-serif text-xs hover:border-[var(--accent-ink)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  lim (x → 0)
                </button>
                {[
                  'sin',
                  'cos',
                  'tan',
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
                  'Pr',
                ].map((fn) => (
                  <button
                    key={fn}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'func', name: fn })}
                    className="px-2.5 py-1.5 rounded border font-serif text-xs hover:border-[var(--accent-ink)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {fn}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openGallery === 'accent' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Acentos, Chaves Horizontais e Estilos Matemáticos
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(
                  [
                    ['bar', 'x̄', 'Barra / Média'],
                    ['hat', 'x̂', 'Chapéu / Estimador'],
                    ['vec', 'v⃗', 'Vetor (Seta)'],
                    ['overrightarrow', 'AB⃗', 'Vetor Longo'],
                    ['tilde', 'x̃', 'Til'],
                    ['dot', 'ẋ', 'Derivada 1 ponto'],
                    ['ddot', 'ẍ', 'Derivada 2 pontos'],
                    ['overline', 'AB̅', 'Segmento / Conjugado'],
                    ['underline', 'x̲', 'Sublinhado'],
                    ['overbrace', '⏞', 'Chave Superior'],
                    ['underbrace', '⏟', 'Chave Inferior'],
                    ['mathbf', 'v (Negrito)', 'Vetor / Matriz Negrito'],
                    ['mathcal', 'ℒ (Caligráfico)', 'Letra Caligráfica'],
                  ] as const
                ).map(([accent, glyph, label]) => (
                  <button
                    key={accent}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'accent', accent })}
                    className="p-2 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="text-sm font-serif mb-0.5">{glyph}</div>
                    <div className="text-[11px] font-medium">{label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {openGallery === 'systems' && (
            <div className="space-y-3">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Sistemas de Equações (Estilo Caderno) &amp; Ramos
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  data-testid="insert-system-2eq"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 2, cols: 1 })}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center gap-2.5"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <span className="font-serif text-2xl leading-none text-slate-800">{'{'}</span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold">Sistema 2 Equações</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">1 coluna · Enter adiciona linha</div>
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="insert-system-3eq"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 3, cols: 1 })}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center gap-2.5"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <span className="font-serif text-2xl leading-none text-slate-800">{'{'}</span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold">Sistema 3 Equações</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">3 incógnitas (x, y, z)</div>
                  </div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 4, cols: 1 })}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center gap-2.5"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <span className="font-serif text-2xl leading-none text-slate-800">{'{'}</span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold">Sistema 4 Equações</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">Bloco multi-linha limpo</div>
                  </div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 2, cols: 2 })}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center gap-2.5"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <span className="font-serif text-2xl leading-none text-slate-800">{'{'}</span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold">Função por Ramos (2 col.)</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">Expressão + condição</div>
                  </div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickStructure({ kind: 'matrix', env: 'aligned', rows: 2, cols: 2 })}
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center gap-2.5"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <span className="font-serif text-base leading-none text-slate-800">=</span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold">Alinhamento pelo =</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">Deduções passo a passo</div>
                  </div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    pickFragment('\\begin{cases} 2x + y = 5 \\\\ x - 3y = -1 \\end{cases}')
                  }
                  className="p-2.5 rounded border text-left hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer flex items-center gap-2.5"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <span className="font-serif text-2xl leading-none text-slate-800">{'{'}</span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold">Exemplo 2×2 preenchido</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">Pronto a editar</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {openGallery === 'space' && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                Espaços Horizontais (ou prima a tecla Espaço no teclado)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    ['space', '␣', 'Espaço normal', '\\ '],
                    ['thin', '·', 'Espaço fino', '\\,'],
                    ['med', '··', 'Espaço médio', '\\;'],
                    ['quad', '⇥', 'Tabulação (quad)', '\\quad'],
                    ['qquad', '⇥⇥', 'Tabulação dupla', '\\qquad'],
                  ] as const
                ).map(([spaceKind, glyph, label, cmd]) => (
                  <button
                    key={spaceKind}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'space', spaceKind })}
                    className="p-2 rounded border text-center hover:border-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="font-mono text-sm mb-0.5">{glyph}</div>
                    <div className="text-[11px] font-medium">{label}</div>
                    <div className="text-[10px] font-mono text-[var(--text-subtle)]">{cmd}</div>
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
                {/* Word-style interactive 6x6 grid picker */}
                <div>
                  <div
                    className="grid grid-cols-6 gap-1 p-1.5 rounded border"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {Array.from({ length: 6 }, (_, rIdx) =>
                      Array.from({ length: 6 }, (_, cIdx) => {
                        const r = rIdx + 1;
                        const c = cIdx + 1;
                        const active = r <= matrixHover.r && c <= matrixHover.c;
                        return (
                          <button
                            key={`${r}-${c}`}
                            type="button"
                            aria-label={`Inserir matriz ${r} por ${c}`}
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setMatrixHover({ r, c })}
                            onClick={() =>
                              pickStructure({ kind: 'matrix', env: matrixEnv, rows: r, cols: c })
                            }
                            className="w-5 h-5 rounded border cursor-pointer transition-colors"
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

                {/* Quick Presets + Cases + Aligned */}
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
                    onClick={() => pickStructure({ kind: 'matrix', env: 'cases', rows: 2, cols: 1 })}
                    className="px-2.5 py-1.5 rounded border text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    {'{ Sistema (2 eq.)'}
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickStructure({ kind: 'matrix', env: 'aligned', rows: 2, cols: 2 })}
                    className="px-2.5 py-1.5 rounded border text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    Alinhamento (2 linhas)
                  </button>
                </div>
              </div>
            </div>
          )}

          {openGallery === 'symbols' && (
            <div className="space-y-2.5">
              {/* Search & Pin bar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
                  <input
                    type="text"
                    value={symbolQuery}
                    onChange={(e) => setSymbolQuery(e.target.value)}
                    placeholder="Pesquisar símbolo (ex.: alfa, seta, real, pertence)..."
                    aria-label="Pesquisar símbolo matemático"
                    className="w-full pl-8 pr-2.5 py-1.5 rounded border text-xs"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setKeepSymbolsOpen((v) => !v)}
                  className="px-2 py-1.5 rounded border text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: keepSymbolsOpen ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: keepSymbolsOpen ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: keepSymbolsOpen ? 'var(--accent-ink)' : 'var(--text-subtle)',
                  }}
                  title="Manter janela aberta para inserir vários símbolos seguidos"
                >
                  {keepSymbolsOpen ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                  <span>{keepSymbolsOpen ? 'Fixado' : 'Auto-fechar'}</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setOpenGallery(null)}
                  aria-label="Fechar catálogo de símbolos"
                  className="p-1.5 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1 border-b pb-2" style={{ borderColor: 'var(--border-hairline)' }}>
                {SYMBOL_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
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
              {filteredSymbols.length === 0 ? (
                <div className="py-4 text-center text-xs text-[var(--text-subtle)]">
                  Nenhum símbolo corresponde a &ldquo;{symbolQuery}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-8 sm:grid-cols-12 gap-1.5">
                  {filteredSymbols.map((sym) => (
                    <button
                      key={sym.latex}
                      type="button"
                      title={`${sym.title} (${sym.latex})`}
                      aria-label={sym.title}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onInsertSymbol(sym);
                        if (!keepSymbolsOpen) setOpenGallery(null);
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
              )}
            </div>
          )}

          {openGallery === 'templates' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
                <input
                  type="text"
                  value={templateQuery}
                  onChange={(e) => setTemplateQuery(e.target.value)}
                  placeholder="Pesquisar modelo (ex.: sistema, frações, bayes, matriz, taylor)..."
                  aria-label="Pesquisar modelos de equação"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
              </div>
              {Object.entries(groupedTemplates).map(([cat, items]) => (
                <div key={cat}>
                  <div className="text-[11px] font-semibold text-[var(--text-subtle)] mb-1.5">
                    {cat}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {items.map((tpl) => {
                      const parsed = parsedTemplateAsts.get(tpl.id) || [];
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          data-template-card={tpl.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => pickTemplate(tpl.latex)}
                          className="p-2.5 rounded-lg border text-left hover:border-[var(--accent-ink)] hover:shadow-sm cursor-pointer transition-all flex flex-col gap-1.5"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div className="text-[11px] font-semibold text-[var(--text-ink)] truncate">
                            {tpl.name}
                          </div>
                          <div
                            className="rounded border border-slate-200/90 px-3 py-2 flex items-center justify-start overflow-x-auto text-[15px] leading-snug text-slate-900"
                            style={{
                              backgroundColor: '#FFFEFA',
                              backgroundImage:
                                'repeating-linear-gradient(to bottom, transparent 0px, transparent 19px, rgba(148, 163, 184, 0.16) 20px)',
                            }}
                          >
                            <MathAstRenderer
                              root={parsed}
                              cursor={{ path: [], offset: 0 }}
                              selection={null}
                              focused={false}
                              interactive={false}
                              onSelectCursor={() => {}}
                            />
                          </div>
                        </button>
                      );
                    })}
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
