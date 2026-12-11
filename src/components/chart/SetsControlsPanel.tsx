import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  ChartBuilderSpec,
  SetOperationKind,
  SetRegionKey,
  VennFunctionPair,
} from '../../types/editor';
import { analyzeVennFunctionRelation, parseSetElements } from '../../utils/mathDiagrams';

interface SetsControlsPanelProps {
  spec: ChartBuilderSpec;
  tab: 'dados' | 'eixos';
  onChange: (updater: (prev: ChartBuilderSpec) => ChartBuilderSpec) => void;
  inputStyle: React.CSSProperties;
  surfaceInputStyle: React.CSSProperties;
}

const OPERATIONS_2: { id: SetOperationKind; label: string }[] = [
  { id: 'intersection', label: 'Interseção (A ∩ B)' },
  { id: 'union', label: 'Reunião (A ∪ B)' },
  { id: 'diff-ab', label: 'Diferença (A \\ B)' },
  { id: 'diff-ba', label: 'Diferença (B \\ A)' },
  { id: 'sym-diff', label: 'Diferença Simétrica (A △ B)' },
  { id: 'complement-a', label: 'Complementar de A (U \\ A)' },
  { id: 'complement-union', label: 'Complementar da Reunião (U \\ (A ∪ B))' },
  { id: 'complement-inter', label: 'Complementar da Interseção (U \\ (A ∩ B))' },
  { id: 'disjoint', label: 'Conjuntos Disjuntos (A ∩ B = ∅)' },
  { id: 'subset', label: 'Inclusão (B ⊂ A)' },
  { id: 'none', label: 'Apenas Conjuntos (sem destaque)' },
  { id: 'custom', label: 'Regiões Manuais' },
];

const OPERATIONS_3: { id: SetOperationKind; label: string }[] = [
  { id: 'intersection', label: 'Interseção (A ∩ B ∩ C)' },
  { id: 'union', label: 'Reunião (A ∪ B ∪ C)' },
  { id: 'diff-ab', label: 'Diferença (A \\ B)' },
  { id: 'diff-ba', label: 'Diferença (B \\ A)' },
  { id: 'sym-diff', label: 'Diferença Simétrica (A △ B △ C)' },
  { id: 'complement-a', label: 'Complementar de A (U \\ A)' },
  { id: 'complement-union', label: 'Complementar da Reunião' },
  { id: 'complement-inter', label: 'Complementar da Interseção' },
  { id: 'none', label: 'Apenas Conjuntos (sem destaque)' },
  { id: 'custom', label: 'Regiões Manuais' },
];

export const SetsControlsPanel: React.FC<SetsControlsPanelProps> = ({
  spec,
  tab,
  onChange,
  inputStyle,
  surfaceInputStyle,
}) => {
  const diagramMode = spec.setsDiagramMode === 'function' ? 'function' : 'venn';
  const count: 2 | 3 = spec.setsCount === 3 ? 3 : 2;
  const op: SetOperationKind = spec.setsOperation || 'intersection';
  const lblA = spec.setsLabelA || 'A';
  const lblB = spec.setsLabelB || 'B';
  const lblC = spec.setsLabelC || 'C';
  const customRegions = spec.setsCustomRegions || ['AB'];
  const domElements = parseSetElements(spec.setsElementsA);
  const codElements = parseSetElements(spec.setsElementsB);
  const pairs: VennFunctionPair[] = spec.setsFunctionPairs || [];
  const fnAnalysis = analyzeVennFunctionRelation(spec.setsElementsA, spec.setsElementsB, pairs);

  const regionOptions: { key: SetRegionKey; label: string }[] =
    count === 2
      ? [
          { key: 'A', label: `${lblA} \\ ${lblB}` },
          { key: 'AB', label: `${lblA} ∩ ${lblB}` },
          { key: 'B', label: `${lblB} \\ ${lblA}` },
          { key: 'U', label: `Fora (${spec.setsUniverseLabel || 'U'})` },
        ]
      : [
          { key: 'A', label: `Só ${lblA}` },
          { key: 'B', label: `Só ${lblB}` },
          { key: 'C', label: `Só ${lblC}` },
          { key: 'AB', label: `${lblA} ∩ ${lblB}` },
          { key: 'AC', label: `${lblA} ∩ ${lblC}` },
          { key: 'BC', label: `${lblB} ∩ ${lblC}` },
          { key: 'ABC', label: `${lblA} ∩ ${lblB} ∩ ${lblC}` },
          { key: 'U', label: `Fora (${spec.setsUniverseLabel || 'U'})` },
        ];

  if (tab === 'eixos') {
    return (
      <div className="space-y-3">
        {/* Circle / Oval Positioning & Element Spacing */}
        <div className="p-2.5 rounded border space-y-2.5" style={inputStyle}>
          <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
            Posicionamento &amp; Espaçamento Interno
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <label htmlFor="sets-offset-x">Posição horizontal (Esq. ↔ Dir.)</label>
              <span className="font-mono">{spec.setsOffsetX ?? 0}px</span>
            </div>
            <input
              id="sets-offset-x"
              type="range"
              min={-75}
              max={75}
              step={5}
              value={spec.setsOffsetX ?? 0}
              onChange={(e) =>
                onChange((s) => ({ ...s, setsOffsetX: Number(e.target.value) }))
              }
              className="w-full accent-[var(--accent-ink)] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <label htmlFor="sets-circle-spread">
                {diagramMode === 'function'
                  ? 'Distância entre conjuntos (A ↔ B)'
                  : 'Abertura / separação dos círculos'}
              </label>
              <span className="font-mono">{Math.round((spec.setsCircleSpread ?? 1) * 100)}%</span>
            </div>
            <input
              id="sets-circle-spread"
              type="range"
              min={65}
              max={140}
              step={5}
              value={Math.round((spec.setsCircleSpread ?? 1) * 100)}
              onChange={(e) =>
                onChange((s) => ({ ...s, setsCircleSpread: Number(e.target.value) / 100 }))
              }
              className="w-full accent-[var(--accent-ink)] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <label htmlFor="sets-elem-spacing">Espaçamento entre elementos / números</label>
              <span className="font-mono">{Math.round((spec.setsElementSpacing ?? 1) * 100)}%</span>
            </div>
            <input
              id="sets-elem-spacing"
              type="range"
              min={70}
              max={180}
              step={5}
              value={Math.round((spec.setsElementSpacing ?? 1) * 100)}
              onChange={(e) =>
                onChange((s) => ({ ...s, setsElementSpacing: Number(e.target.value) / 100 }))
              }
              className="w-full accent-[var(--accent-ink)] cursor-pointer"
            />
          </div>
        </div>

        <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
          <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
            Estilo Visual (Manual de Matemática PT)
          </div>

          {diagramMode === 'venn' ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1" htmlFor="sets-content-mode">
                    Conteúdo das regiões
                  </label>
                  <select
                    id="sets-content-mode"
                    value={spec.setsContentMode || 'elements'}
                    onChange={(e) =>
                      onChange((s) => ({
                        ...s,
                        setsContentMode: e.target.value as 'elements' | 'abstract' | 'cardinality',
                      }))
                    }
                    className="w-full p-1.5 rounded border"
                    style={surfaceInputStyle}
                  >
                    <option value="elements">Elementos explícitos</option>
                    <option value="cardinality">Cardinalidades (#)</option>
                    <option value="abstract">Apenas regiões (abstrato)</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1" htmlFor="sets-shading-style">
                    Estilo do sombreado
                  </label>
                  <select
                    id="sets-shading-style"
                    value={spec.setsShadingStyle || 'both'}
                    onChange={(e) =>
                      onChange((s) => ({
                        ...s,
                        setsShadingStyle: e.target.value as 'hatch' | 'fill' | 'both',
                      }))
                    }
                    className="w-full p-1.5 rounded border"
                    style={surfaceInputStyle}
                  >
                    <option value="both">Cor suave + Riscado diagonal</option>
                    <option value="hatch">Riscado diagonal clássico</option>
                    <option value="fill">Preenchimento suave</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={spec.setsShowElementDots !== false}
                    onChange={(e) =>
                      onChange((s) => ({ ...s, setsShowElementDots: e.target.checked }))
                    }
                  />
                  Mostrar ponto (•) antes de cada elemento
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={spec.setsShowFormulaBar !== false}
                    onChange={(e) =>
                      onChange((s) => ({ ...s, setsShowFormulaBar: e.target.checked }))
                    }
                  />
                  Mostrar expressão e resultado em baixo
                </label>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={spec.setsFunctionShowCodomain !== false}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsFunctionShowCodomain: e.target.checked }))
                  }
                />
                Destacar imagens do Contradomínio CD(f)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={spec.setsShowFormulaBar !== false}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsShowFormulaBar: e.target.checked }))
                  }
                />
                Mostrar classificação e contradomínio em baixo
              </label>
            </div>
          )}
        </div>

        <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
          <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
            Nomes e Cores dos Conjuntos
          </div>
          <div className="grid grid-cols-2 gap-2">
            {diagramMode === 'venn' ? (
              <div>
                <label className="block mb-1" htmlFor="sets-label-u">
                  Universo
                </label>
                <input
                  id="sets-label-u"
                  type="text"
                  value={spec.setsUniverseLabel || 'U'}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsUniverseLabel: e.target.value }))
                  }
                  maxLength={4}
                  className="w-full p-1.5 rounded border font-serif italic font-semibold"
                  style={surfaceInputStyle}
                />
              </div>
            ) : (
              <div>
                <label className="block mb-1" htmlFor="sets-fn-name">
                  Nome da função / relação
                </label>
                <input
                  id="sets-fn-name"
                  type="text"
                  value={spec.setsFunctionLabel || 'f'}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsFunctionLabel: e.target.value }))
                  }
                  maxLength={4}
                  className="w-full p-1.5 rounded border font-serif italic font-semibold"
                  style={surfaceInputStyle}
                />
              </div>
            )}
            <div>
              <label className="block mb-1" htmlFor="sets-hi-color">
                {diagramMode === 'function' ? 'Cor das setas' : 'Cor do destaque (operação)'}
              </label>
              <input
                id="sets-hi-color"
                type="color"
                value={spec.setsHighlightColor || '#1D4ED8'}
                onChange={(e) =>
                  onChange((s) => ({ ...s, setsHighlightColor: e.target.value }))
                }
                className="w-full h-8 rounded border-0 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block mb-1">{diagramMode === 'function' ? 'Partida' : 'Conjunto 1'}</label>
              <div className="flex items-center gap-1">
                <input
                  type="color"
                  value={spec.setsColorA || '#1D4ED8'}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsColorA: e.target.value }))
                  }
                  className="w-6 h-7 rounded border-0 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={lblA}
                  maxLength={4}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsLabelA: e.target.value }))
                  }
                  className="w-full p-1 rounded border text-xs font-serif italic font-semibold"
                  style={surfaceInputStyle}
                />
              </div>
            </div>
            <div>
              <label className="block mb-1">{diagramMode === 'function' ? 'Chegada' : 'Conjunto 2'}</label>
              <div className="flex items-center gap-1">
                <input
                  type="color"
                  value={spec.setsColorB || '#B45309'}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsColorB: e.target.value }))
                  }
                  className="w-6 h-7 rounded border-0 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={lblB}
                  maxLength={4}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsLabelB: e.target.value }))
                  }
                  className="w-full p-1 rounded border text-xs font-serif italic font-semibold"
                  style={surfaceInputStyle}
                />
              </div>
            </div>
            {diagramMode === 'venn' && count === 3 && (
              <div>
                <label className="block mb-1">Conjunto 3</label>
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={spec.setsColorC || '#0F766E'}
                    onChange={(e) =>
                      onChange((s) => ({ ...s, setsColorC: e.target.value }))
                    }
                    className="w-6 h-7 rounded border-0 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={lblC}
                    maxLength={4}
                    onChange={(e) =>
                      onChange((s) => ({ ...s, setsLabelC: e.target.value }))
                    }
                    className="w-full p-1 rounded border text-xs font-serif italic font-semibold"
                    style={surfaceInputStyle}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Diagram Mode Switch: Venn Operations vs Function / Relation Arrow Diagram */}
      <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">Modo de Representação</span>
          <div
            role="group"
            aria-label="Modo de diagrama de conjuntos ou função"
            className="inline-flex rounded border p-0.5 gap-0.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {(
              [
                ['venn', 'Operações (Venn)'],
                ['function', 'Função / Relação'],
              ] as const
            ).map(([mId, mLabel]) => (
              <button
                key={mId}
                type="button"
                data-sets-diagram-mode={mId}
                onClick={() => onChange((s) => ({ ...s, setsDiagramMode: mId }))}
                className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: diagramMode === mId ? 'var(--accent-ink)' : 'transparent',
                  color: diagramMode === mId ? '#FFFFFF' : 'var(--text-ink)',
                }}
              >
                {mLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {diagramMode === 'function' ? (
        <>
          {/* Quick Function Classification Presets */}
          <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
            <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
              Exemplos Rápidos (Relações &amp; Funções)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  {
                    label: 'Bijetiva',
                    a: '1, 2, 3',
                    b: '2, 4, 6',
                    pairs: [
                      { from: '1', to: '2' },
                      { from: '2', to: '4' },
                      { from: '3', to: '6' },
                    ],
                  },
                  {
                    label: 'Injetiva',
                    a: '1, 2, 3',
                    b: '2, 4, 6, 8',
                    pairs: [
                      { from: '1', to: '2' },
                      { from: '2', to: '4' },
                      { from: '3', to: '6' },
                    ],
                  },
                  {
                    label: 'Sobrejetiva',
                    a: '1, 2, 3, 4',
                    b: 'a, b, c',
                    pairs: [
                      { from: '1', to: 'a' },
                      { from: '2', to: 'b' },
                      { from: '3', to: 'c' },
                      { from: '4', to: 'c' },
                    ],
                  },
                  {
                    label: 'Não função',
                    a: '1, 2, 3',
                    b: 'a, b, c',
                    pairs: [
                      { from: '1', to: 'a' },
                      { from: '1', to: 'b' },
                      { from: '2', to: 'c' },
                    ],
                  },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onChange((s) => ({
                      ...s,
                      setsElementsA: preset.a,
                      setsElementsB: preset.b,
                      setsFunctionPairs: [...preset.pairs],
                    }))
                  }
                  className="py-1 px-2 rounded border text-[11px] font-medium cursor-pointer hover:border-[var(--accent-ink)]"
                  style={surfaceInputStyle}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Domain & Codomain */}
          <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1" htmlFor="sets-fn-dom">
                  Domínio ({lblA})
                </label>
                <input
                  id="sets-fn-dom"
                  type="text"
                  value={spec.setsElementsA ?? ''}
                  onChange={(e) => onChange((s) => ({ ...s, setsElementsA: e.target.value }))}
                  placeholder="1, 2, 3"
                  className="w-full p-1.5 rounded border font-mono text-xs"
                  style={surfaceInputStyle}
                />
              </div>
              <div>
                <label className="block mb-1" htmlFor="sets-fn-cod">
                  Chegada ({lblB})
                </label>
                <input
                  id="sets-fn-cod"
                  type="text"
                  value={spec.setsElementsB ?? ''}
                  onChange={(e) => onChange((s) => ({ ...s, setsElementsB: e.target.value }))}
                  placeholder="2, 4, 6"
                  className="w-full p-1.5 rounded border font-mono text-xs"
                  style={surfaceInputStyle}
                />
              </div>
            </div>

            <div
              className="px-2.5 py-1.5 rounded border text-[11px] font-medium"
              style={{
                backgroundColor: fnAnalysis.isFunction ? 'var(--accent-soft)' : 'rgba(220, 38, 38, 0.08)',
                borderColor: fnAnalysis.isFunction ? 'var(--accent-ink)' : 'var(--danger-ink)',
                color: fnAnalysis.isFunction ? 'var(--accent-ink)' : 'var(--danger-ink)',
              }}
            >
              {fnAnalysis.classification}
            </div>
          </div>

          {/* Correspondence Arrows */}
          <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Correspondências (Setas x → y)</span>
              <button
                type="button"
                onClick={() => {
                  const firstDom = domElements[0] || '1';
                  const firstCod = codElements[0] || '2';
                  onChange((s) => ({
                    ...s,
                    setsFunctionPairs: [
                      ...(s.setsFunctionPairs || []),
                      { from: firstDom, to: firstCod },
                    ],
                  }));
                }}
                className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] cursor-pointer hover:underline"
              >
                <Plus className="w-3 h-3" /> Nova Seta
              </button>
            </div>

            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
              {pairs.map((pair, idx) => (
                <div key={`${pair.from}-${pair.to}-${idx}`} className="flex items-center gap-1.5">
                  <select
                    value={pair.from}
                    aria-label={`Origem da seta ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...pairs];
                      next[idx] = { ...pair, from: e.target.value };
                      onChange((s) => ({ ...s, setsFunctionPairs: next }));
                    }}
                    className="flex-1 p-1 rounded border font-mono text-xs"
                    style={surfaceInputStyle}
                  >
                    {domElements.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <span className="font-bold text-[var(--accent-ink)]">→</span>
                  <select
                    value={pair.to}
                    aria-label={`Destino da seta ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...pairs];
                      next[idx] = { ...pair, to: e.target.value };
                      onChange((s) => ({ ...s, setsFunctionPairs: next }));
                    }}
                    className="flex-1 p-1 rounded border font-mono text-xs"
                    style={surfaceInputStyle}
                  >
                    {codElements.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((s) => ({
                        ...s,
                        setsFunctionPairs: pairs.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1 text-[var(--danger-ink)] cursor-pointer shrink-0"
                    title="Remover correspondência"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* 2 vs 3 Sets + Operation */}
          <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Diagrama de Venn</span>
              <div
                role="group"
                aria-label="Número de conjuntos"
                className="inline-flex rounded border p-0.5 gap-0.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {([2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    data-sets-count={n}
                    onClick={() => onChange((s) => ({ ...s, setsCount: n }))}
                    className="px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: count === n ? 'var(--accent-ink)' : 'transparent',
                      color: count === n ? '#FFFFFF' : 'var(--text-ink)',
                    }}
                  >
                    {n} Conjuntos
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block mb-1 font-medium" htmlFor="sets-operation-select">
                Operação ou Relação
              </label>
              <select
                id="sets-operation-select"
                value={op}
                onChange={(e) =>
                  onChange((s) => ({
                    ...s,
                    setsOperation: e.target.value as SetOperationKind,
                  }))
                }
                className="w-full p-1.5 rounded border"
                style={surfaceInputStyle}
              >
                {(count === 2 ? OPERATIONS_2 : OPERATIONS_3).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            {op === 'custom' && (
              <div className="pt-1">
                <div className="text-[11px] text-[var(--text-subtle)] mb-1">
                  Selecione as regiões a sombreado:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {regionOptions.map((reg) => {
                    const checked = customRegions.includes(reg.key);
                    return (
                      <label
                        key={reg.key}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] cursor-pointer"
                        style={{
                          backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          borderColor: checked ? 'var(--accent-ink)' : 'var(--border-hairline)',
                          color: checked ? 'var(--accent-ink)' : 'var(--text-ink)',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...customRegions, reg.key]
                              : customRegions.filter((k) => k !== reg.key);
                            onChange((s) => ({ ...s, setsCustomRegions: next }));
                          }}
                        />
                        {reg.label}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Elements per Set */}
          <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Elementos dos Conjuntos</span>
              <span className="text-[10.5px] text-[var(--text-subtle)]">Separar por vírgulas</span>
            </div>

            <div>
              <label className="block mb-1" htmlFor="sets-el-a">
                Conjunto {lblA}
              </label>
              <input
                id="sets-el-a"
                type="text"
                value={spec.setsElementsA ?? ''}
                onChange={(e) => onChange((s) => ({ ...s, setsElementsA: e.target.value }))}
                placeholder="Ex.: 1, 2, 3, 4"
                className="w-full p-1.5 rounded border font-mono text-xs"
                style={surfaceInputStyle}
              />
            </div>

            <div>
              <label className="block mb-1" htmlFor="sets-el-b">
                Conjunto {lblB}
              </label>
              <input
                id="sets-el-b"
                type="text"
                value={spec.setsElementsB ?? ''}
                onChange={(e) => onChange((s) => ({ ...s, setsElementsB: e.target.value }))}
                placeholder="Ex.: 3, 4, 5, 6"
                className="w-full p-1.5 rounded border font-mono text-xs"
                style={surfaceInputStyle}
              />
            </div>

            {count === 3 && (
              <div>
                <label className="block mb-1" htmlFor="sets-el-c">
                  Conjunto {lblC}
                </label>
                <input
                  id="sets-el-c"
                  type="text"
                  value={spec.setsElementsC ?? ''}
                  onChange={(e) => onChange((s) => ({ ...s, setsElementsC: e.target.value }))}
                  placeholder="Ex.: 4, 6, 7, 8"
                  className="w-full p-1.5 rounded border font-mono text-xs"
                  style={surfaceInputStyle}
                />
              </div>
            )}

            <div>
              <label className="block mb-1" htmlFor="sets-el-u">
                Outros elementos em {spec.setsUniverseLabel || 'U'} (fora de {lblA}, {lblB}
                {count === 3 ? `, ${lblC}` : ''})
              </label>
              <input
                id="sets-el-u"
                type="text"
                value={spec.setsElementsU ?? ''}
                onChange={(e) => onChange((s) => ({ ...s, setsElementsU: e.target.value }))}
                placeholder="Ex.: 9, 10"
                className="w-full p-1.5 rounded border font-mono text-xs"
                style={surfaceInputStyle}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};
