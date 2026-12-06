import React, { useMemo, useState } from 'react';
import { Sigma, X } from 'lucide-react';
import type { EquationSpec } from '../types/editor';
import { renderLatexToSvg } from '../utils/mathSvg';

interface EquationModalProps {
  open: boolean;
  initialSpec: EquationSpec | null;
  onClose: () => void;
  onInsert: (spec: EquationSpec, svgDataUrl: string) => void;
}

const SYMBOL_GROUPS: {
  id: string;
  label: string;
  items: { label: string; tex: string; title: string }[];
}[] = [
  {
    id: 'ops',
    label: 'Frações & Raízes',
    items: [
      { label: 'a/b', tex: '\\frac{a}{b}', title: 'Fração' },
      { label: '√x', tex: '\\sqrt{x}', title: 'Raiz quadrada' },
      { label: 'ⁿ√x', tex: '\\sqrt[n]{x}', title: 'Raiz n-ésima' },
      { label: 'xⁿ', tex: 'x^{n}', title: 'Potência' },
      { label: 'xᵢ', tex: 'x_{i}', title: 'Subscrito' },
      { label: '±', tex: '\\pm ', title: 'Mais ou menos' },
      { label: '≠', tex: '\\neq ', title: 'Diferente' },
      { label: '≤', tex: '\\leq ', title: 'Menor ou igual' },
      { label: '≥', tex: '\\geq ', title: 'Maior ou igual' },
      { label: '≈', tex: '\\approx ', title: 'Aproximado' },
    ],
  },
  {
    id: 'calc',
    label: 'Cálculo & Somatórios',
    items: [
      { label: '∑', tex: '\\sum_{i=1}^{n} x_i', title: 'Somatório' },
      { label: '∏', tex: '\\prod_{i=1}^{n} x_i', title: 'Produtório' },
      { label: '∫', tex: '\\int_{a}^{b} f(x)\\,dx', title: 'Integral definida' },
      { label: 'lim', tex: '\\lim_{x \\to \\infty} ', title: 'Limite' },
      { label: '∂y/∂x', tex: '\\frac{\\partial y}{\\partial x}', title: 'Derivada parcial' },
      { label: '∞', tex: '\\infty ', title: 'Infinito' },
    ],
  },
  {
    id: 'stats',
    label: 'Estatística & Matrizes',
    items: [
      { label: 'x̄', tex: '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i', title: 'Média amostral' },
      { label: 'σ²', tex: '\\sigma^2', title: 'Variância' },
      { label: 'Matriz 2×2', tex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', title: 'Matriz 2x2' },
      { label: 'Sistema', tex: '\\begin{cases} x + y = 1 \\\\ x - y = 0 \\end{cases}', title: 'Sistema de equações' },
      { label: 'p-val', tex: 'p < 0.05', title: 'Valor-p' },
      { label: 'χ²', tex: '\\chi^2', title: 'Qui-quadrado' },
    ],
  },
  {
    id: 'greek',
    label: 'Gregas & Conjuntos',
    items: [
      { label: 'α', tex: '\\alpha ', title: 'Alfa' },
      { label: 'β', tex: '\\beta ', title: 'Beta' },
      { label: 'γ', tex: '\\gamma ', title: 'Gama' },
      { label: 'Δ', tex: '\\Delta ', title: 'Delta' },
      { label: 'θ', tex: '\\theta ', title: 'Teta' },
      { label: 'λ', tex: '\\lambda ', title: 'Lambda' },
      { label: 'μ', tex: '\\mu ', title: 'Mu' },
      { label: 'σ', tex: '\\sigma ', title: 'Sigma' },
      { label: '∈', tex: '\\in ', title: 'Pertence' },
      { label: '∀', tex: '\\forall ', title: 'Para todo' },
    ],
  },
];

const QUICK_FORMULAS: { name: string; tex: string }[] = [
  { name: 'Fórmula Resolvente (Bhaskara)', tex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
  { name: 'Desvio Padrão Amostral', tex: 's = \\sqrt{\\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2}' },
  { name: 'Teorema de Bayes', tex: 'P(A|B) = \\frac{P(B|A)\\,P(A)}{P(B)}' },
  { name: 'Regressão Linear Simples', tex: '\\hat{y}_i = \\beta_0 + \\beta_1 x_i + \\varepsilon_i' },
];

export const EquationModal: React.FC<EquationModalProps> = ({
  open,
  initialSpec,
  onClose,
  onInsert,
}) => {
  const [latex, setLatex] = useState(
    initialSpec?.latex || '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i'
  );
  const [displayMode, setDisplayMode] = useState(initialSpec?.displayMode ?? true);
  const [label, setLabel] = useState(initialSpec?.label ?? '(1)');
  const [activeGroup, setActiveGroup] = useState('ops');

  // Sync when editing an existing equation node
  React.useEffect(() => {
    if (open && initialSpec) {
      setLatex(initialSpec.latex);
      setDisplayMode(initialSpec.displayMode);
      setLabel(initialSpec.label || '');
    } else if (open && !initialSpec) {
      setLatex('\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i');
      setDisplayMode(true);
      setLabel('(1)');
    }
  }, [open, initialSpec]);

  const rendered = useMemo(() => renderLatexToSvg(latex, displayMode), [latex, displayMode]);

  if (!open) return null;

  const currentGroup = SYMBOL_GROUPS.find((g) => g.id === activeGroup) || SYMBOL_GROUPS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Editor Visual de Equações"
    >
      <div
        className="w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2">
            <Sigma className="w-4 h-4 text-[var(--accent-ink)]" />
            <h2 className="font-editorial-display text-base font-semibold">
              Editor Visual de Equações (LaTeX → SVG/PNG)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor de equações"
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Symbol Category Tabs */}
          <div>
            <div className="flex flex-wrap gap-1 mb-2">
              {SYMBOL_GROUPS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setActiveGroup(grp.id)}
                  className="px-2.5 py-1 rounded border text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      activeGroup === grp.id ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                    borderColor:
                      activeGroup === grp.id ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: activeGroup === grp.id ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  {grp.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 p-2.5 rounded-lg border" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
              {currentGroup.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  title={item.title}
                  onClick={() => setLatex((prev) => (prev ? `${prev} ${item.tex}` : item.tex))}
                  className="px-2.5 py-1 rounded border font-code text-xs cursor-pointer hover:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Formulas */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--text-subtle)]">Modelos:</span>
            {QUICK_FORMULAS.map((q) => (
              <button
                key={q.name}
                type="button"
                onClick={() => setLatex(q.tex)}
                className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {q.name}
              </button>
            ))}
          </div>

          {/* LaTeX Editor + Options */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Código LaTeX</label>
              <textarea
                rows={3}
                value={latex}
                onChange={(e) => setLatex(e.target.value)}
                className="w-full p-2.5 rounded border font-code text-xs"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
            </div>
            <div className="space-y-2.5">
              <div>
                <label className="block font-medium mb-1">Modo de Exibição</label>
                <select
                  value={displayMode ? 'block' : 'inline'}
                  onChange={(e) => setDisplayMode(e.target.value === 'block')}
                  className="w-full p-2 rounded border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <option value="block">Bloco Centrado (Display)</option>
                  <option value="inline">Em Linha (Inline)</option>
                </select>
              </div>
              {displayMode && (
                <div>
                  <label className="block font-medium mb-1">Numeração (opcional)</label>
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="(1)"
                    className="w-full p-2 rounded border text-xs"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Live Preview */}
          <div>
            <div className="text-[11px] font-medium text-[var(--text-subtle)] mb-1">
              Pré-visualização Vetorial (Pronta para Impressão e DOCX)
            </div>
            <div
              className="p-6 rounded-lg border flex items-center justify-between bg-white text-slate-900 min-h-[84px]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex-1 flex justify-center overflow-x-auto">
                <img src={rendered.dataUrl} alt={latex} className="max-h-24" />
              </div>
              {displayMode && label && (
                <span className="ml-4 font-serif text-sm text-slate-700">{label}</span>
              )}
            </div>
            {rendered.error && (
              <p className="mt-1 text-[11px] text-[var(--danger-ink)]">{rendered.error}</p>
            )}
          </div>
        </div>

        <div
          className="px-5 py-3 border-t flex justify-end gap-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onInsert({ latex, displayMode, label }, rendered.dataUrl)}
            className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {initialSpec ? 'Atualizar Equação' : 'Inserir Equação no Texto'}
          </button>
        </div>
      </div>
    </div>
  );
};
