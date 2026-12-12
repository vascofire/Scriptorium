import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  ChartBuilderSpec,
  SetOperationKind,
  SetRegionKey,
  VennFunctionPair,
} from '../../types/editor';
import { analyzeVennFunctionRelation, parseSetElements } from '../../utils/mathDiagrams';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface SetsControlsPanelProps {
  spec: ChartBuilderSpec;
  tab: 'dados' | 'eixos';
  onChange: (updater: (prev: ChartBuilderSpec) => ChartBuilderSpec) => void;
  inputStyle: React.CSSProperties;
  surfaceInputStyle: React.CSSProperties;
}

const OPERATIONS_2: { id: SetOperationKind; labelPt: string; labelEn: string }[] = [
  { id: 'intersection', labelPt: 'Interseção (A ∩ B)', labelEn: 'Intersection (A ∩ B)' },
  { id: 'union', labelPt: 'Reunião (A ∪ B)', labelEn: 'Union (A ∪ B)' },
  { id: 'diff-ab', labelPt: 'Diferença (A \\ B)', labelEn: 'Difference (A \\ B)' },
  { id: 'diff-ba', labelPt: 'Diferença (B \\ A)', labelEn: 'Difference (B \\ A)' },
  { id: 'sym-diff', labelPt: 'Diferença Simétrica (A △ B)', labelEn: 'Symmetric Difference (A △ B)' },
  { id: 'complement-a', labelPt: 'Complementar de A (U \\ A)', labelEn: 'Complement of A (U \\ A)' },
  { id: 'complement-union', labelPt: 'Complementar da Reunião (U \\ (A ∪ B))', labelEn: 'Complement of Union (U \\ (A ∪ B))' },
  { id: 'complement-inter', labelPt: 'Complementar da Interseção (U \\ (A ∩ B))', labelEn: 'Complement of Intersection (U \\ (A ∩ B))' },
  { id: 'disjoint', labelPt: 'Conjuntos Disjuntos (A ∩ B = ∅)', labelEn: 'Disjoint Sets (A ∩ B = ∅)' },
  { id: 'subset', labelPt: 'Inclusão (B ⊂ A)', labelEn: 'Subset (B ⊂ A)' },
  { id: 'none', labelPt: 'Apenas Conjuntos (sem destaque)', labelEn: 'Sets Only (no highlight)' },
  { id: 'custom', labelPt: 'Regiões Manuais', labelEn: 'Manual Regions' },
];

const OPERATIONS_3: { id: SetOperationKind; labelPt: string; labelEn: string }[] = [
  { id: 'intersection', labelPt: 'Interseção (A ∩ B ∩ C)', labelEn: 'Intersection (A ∩ B ∩ C)' },
  { id: 'union', labelPt: 'Reunião (A ∪ B ∪ C)', labelEn: 'Union (A ∪ B ∪ C)' },
  { id: 'diff-ab', labelPt: 'Diferença (A \\ B)', labelEn: 'Difference (A \\ B)' },
  { id: 'diff-ba', labelPt: 'Diferença (B \\ A)', labelEn: 'Difference (B \\ A)' },
  { id: 'sym-diff', labelPt: 'Diferença Simétrica (A △ B △ C)', labelEn: 'Symmetric Difference (A △ B △ C)' },
  { id: 'complement-a', labelPt: 'Complementar de A (U \\ A)', labelEn: 'Complement of A (U \\ A)' },
  { id: 'complement-union', labelPt: 'Complementar da Reunião', labelEn: 'Complement of Union' },
  { id: 'complement-inter', labelPt: 'Complementar da Interseção', labelEn: 'Complement of Intersection' },
  { id: 'none', labelPt: 'Apenas Conjuntos (sem destaque)', labelEn: 'Sets Only (no highlight)' },
  { id: 'custom', labelPt: 'Regiões Manuais', labelEn: 'Manual Regions' },
];

export const SetsControlsPanel: React.FC<SetsControlsPanelProps> = ({
  spec,
  tab,
  onChange,
  inputStyle,
  surfaceInputStyle,
}) => {
  const { pick, uiLocale } = useUiLocale();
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
  const fnAnalysis = analyzeVennFunctionRelation(spec.setsElementsA, spec.setsElementsB, pairs, uiLocale);

  const regionOptions: { key: SetRegionKey; label: string }[] =
    count === 2
      ? [
          { key: 'A', label: `${lblA} \\ ${lblB}` },
          { key: 'AB', label: `${lblA} ∩ ${lblB}` },
          { key: 'B', label: `${lblB} \\ ${lblA}` },
          { key: 'U', label: `${pick('Fora', 'Outside')} (${spec.setsUniverseLabel || 'U'})` },
        ]
      : [
          { key: 'A', label: pick(`Só ${lblA}`, `${lblA} only`) },
          { key: 'B', label: pick(`Só ${lblB}`, `${lblB} only`) },
          { key: 'C', label: pick(`Só ${lblC}`, `${lblC} only`) },
          { key: 'AB', label: `${lblA} ∩ ${lblB}` },
          { key: 'AC', label: `${lblA} ∩ ${lblC}` },
          { key: 'BC', label: `${lblB} ∩ ${lblC}` },
          { key: 'ABC', label: `${lblA} ∩ ${lblB} ∩ ${lblC}` },
          { key: 'U', label: `${pick('Fora', 'Outside')} (${spec.setsUniverseLabel || 'U'})` },
        ];

  if (tab === 'eixos') {
    return (
      <div className="space-y-3">
        {/* Circle / Oval Positioning & Element Spacing */}
        <div className="p-2.5 rounded border space-y-2.5" style={inputStyle}>
          <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
            {pick('Posicionamento & Espaçamento Interno', 'Positioning & Internal Spacing')}
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <label htmlFor="sets-offset-x">
                {pick('Posição horizontal (Esq. ↔ Dir.)', 'Horizontal position (Left ↔ Right)')}
              </label>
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
                  ? pick('Distância entre conjuntos (A ↔ B)', 'Distance between sets (A ↔ B)')
                  : pick('Abertura / separação dos círculos', 'Circle spread / separation')}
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
              <label htmlFor="sets-elem-spacing">
                {pick('Espaçamento entre elementos / números', 'Spacing between elements / numbers')}
              </label>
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
            {pick('Estilo Visual (Manual de Matemática)', 'Visual Style (Math Textbook)')}
          </div>

          {diagramMode === 'venn' ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1" htmlFor="sets-content-mode">
                    {pick('Conteúdo das regiões', 'Region content')}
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
                    <option value="elements">{pick('Elementos explícitos', 'Explicit elements')}</option>
                    <option value="cardinality">{pick('Cardinalidades (#)', 'Cardinalities (#)')}</option>
                    <option value="abstract">{pick('Apenas regiões (abstrato)', 'Regions only (abstract)')}</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1" htmlFor="sets-shading-style">
                    {pick('Estilo do sombreado', 'Shading style')}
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
                    <option value="both">{pick('Cor suave + Riscado diagonal', 'Soft fill + Diagonal hatch')}</option>
                    <option value="hatch">{pick('Riscado diagonal clássico', 'Classic diagonal hatch')}</option>
                    <option value="fill">{pick('Preenchimento suave', 'Soft solid fill')}</option>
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
                  {pick('Mostrar ponto (•) antes de cada elemento', 'Show dot (•) before each element')}
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={spec.setsShowFormulaBar !== false}
                    onChange={(e) =>
                      onChange((s) => ({ ...s, setsShowFormulaBar: e.target.checked }))
                    }
                  />
                  {pick('Mostrar expressão e resultado em baixo', 'Show expression and result below')}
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
                {pick('Destacar imagens do Contradomínio CD(f)', 'Highlight Range / Image set Im(f)')}
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={spec.setsShowFormulaBar !== false}
                  onChange={(e) =>
                    onChange((s) => ({ ...s, setsShowFormulaBar: e.target.checked }))
                  }
                />
                {pick('Mostrar classificação e contradomínio em baixo', 'Show classification and range below')}
              </label>
            </div>
          )}
        </div>

        <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
          <div className="font-semibold text-[11px] text-[var(--accent-ink)]">
            {pick('Nomes e Cores dos Conjuntos', 'Set Names & Colors')}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {diagramMode === 'venn' ? (
              <div>
                <label className="block mb-1" htmlFor="sets-label-u">
                  {pick('Universo', 'Universe')}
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
                  {pick('Nome da função / relação', 'Function / relation name')}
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
                {diagramMode === 'function'
                  ? pick('Cor das setas', 'Arrow color')
                  : pick('Cor do destaque (operação)', 'Highlight color (operation)')}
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
              <label className="block mb-1">
                {diagramMode === 'function' ? pick('Partida', 'Domain') : pick('Conjunto 1', 'Set 1')}
              </label>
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
              <label className="block mb-1">
                {diagramMode === 'function' ? pick('Chegada', 'Codomain') : pick('Conjunto 2', 'Set 2')}
              </label>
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
                <label className="block mb-1">{pick('Conjunto 3', 'Set 3')}</label>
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
          <span className="font-semibold">{pick('Modo de Representação', 'Representation Mode')}</span>
          <div
            role="group"
            aria-label={pick('Modo de diagrama de conjuntos ou função', 'Set or function diagram mode')}
            className="inline-flex rounded border p-0.5 gap-0.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {(
              [
                ['venn', pick('Operações (Venn)', 'Operations (Venn)')],
                ['function', pick('Função / Relação', 'Function / Relation')],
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
              {pick('Exemplos Rápidos (Relações & Funções)', 'Quick Examples (Relations & Functions)')}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  {
                    id: 'bijective',
                    labelPt: 'Bijetiva',
                    labelEn: 'Bijective',
                    a: '1, 2, 3',
                    b: '2, 4, 6',
                    pairs: [
                      { from: '1', to: '2' },
                      { from: '2', to: '4' },
                      { from: '3', to: '6' },
                    ],
                  },
                  {
                    id: 'injective',
                    labelPt: 'Injetiva',
                    labelEn: 'Injective',
                    a: '1, 2, 3',
                    b: '2, 4, 6, 8',
                    pairs: [
                      { from: '1', to: '2' },
                      { from: '2', to: '4' },
                      { from: '3', to: '6' },
                    ],
                  },
                  {
                    id: 'surjective',
                    labelPt: 'Sobrejetiva',
                    labelEn: 'Surjective',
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
                    id: 'not-function',
                    labelPt: 'Não função',
                    labelEn: 'Not a function',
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
                  key={preset.id}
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
                  {pick(preset.labelPt, preset.labelEn)}
                </button>
              ))}
            </div>
          </div>

          {/* Domain & Codomain */}
          <div className="p-2.5 rounded border space-y-2" style={inputStyle}>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1" htmlFor="sets-fn-dom">
                  {pick('Domínio', 'Domain')} ({lblA})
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
                  {pick('Chegada', 'Codomain')} ({lblB})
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
              <span className="font-semibold">
                {pick('Correspondências (Setas x → y)', 'Mappings (Arrows x → y)')}
              </span>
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
                <Plus className="w-3 h-3" /> {pick('Nova Seta', 'New Arrow')}
              </button>
            </div>

            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
              {pairs.map((pair, idx) => (
                <div key={`${pair.from}-${pair.to}-${idx}`} className="flex items-center gap-1.5">
                  <select
                    value={pair.from}
                    aria-label={pick(`Origem da seta ${idx + 1}`, `Arrow ${idx + 1} source`)}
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
                    aria-label={pick(`Destino da seta ${idx + 1}`, `Arrow ${idx + 1} target`)}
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
                    title={pick('Remover correspondência', 'Remove mapping')}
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
              <span className="font-semibold">{pick('Diagrama de Venn', 'Venn Diagram')}</span>
              <div
                role="group"
                aria-label={pick('Número de conjuntos', 'Number of sets')}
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
                    {n} {pick('Conjuntos', 'Sets')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block mb-1 font-medium" htmlFor="sets-operation-select">
                {pick('Operação ou Relação', 'Operation or Relation')}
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
                    {pick(item.labelPt, item.labelEn)}
                  </option>
                ))}
              </select>
            </div>

            {op === 'custom' && (
              <div className="pt-1">
                <div className="text-[11px] text-[var(--text-subtle)] mb-1">
                  {pick('Selecione as regiões a sombreado:', 'Select regions to shade:')}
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
              <span className="font-semibold">{pick('Elementos dos Conjuntos', 'Set Elements')}</span>
              <span className="text-[10.5px] text-[var(--text-subtle)]">
                {pick('Separar por vírgulas', 'Comma-separated')}
              </span>
            </div>

            <div>
              <label className="block mb-1" htmlFor="sets-el-a">
                {pick('Conjunto', 'Set')} {lblA}
              </label>
              <input
                id="sets-el-a"
                type="text"
                value={spec.setsElementsA ?? ''}
                onChange={(e) => onChange((s) => ({ ...s, setsElementsA: e.target.value }))}
                placeholder={pick('Ex.: 1, 2, 3, 4', 'e.g., 1, 2, 3, 4')}
                className="w-full p-1.5 rounded border font-mono text-xs"
                style={surfaceInputStyle}
              />
            </div>

            <div>
              <label className="block mb-1" htmlFor="sets-el-b">
                {pick('Conjunto', 'Set')} {lblB}
              </label>
              <input
                id="sets-el-b"
                type="text"
                value={spec.setsElementsB ?? ''}
                onChange={(e) => onChange((s) => ({ ...s, setsElementsB: e.target.value }))}
                placeholder={pick('Ex.: 3, 4, 5, 6', 'e.g., 3, 4, 5, 6')}
                className="w-full p-1.5 rounded border font-mono text-xs"
                style={surfaceInputStyle}
              />
            </div>

            {count === 3 && (
              <div>
                <label className="block mb-1" htmlFor="sets-el-c">
                  {pick('Conjunto', 'Set')} {lblC}
                </label>
                <input
                  id="sets-el-c"
                  type="text"
                  value={spec.setsElementsC ?? ''}
                  onChange={(e) => onChange((s) => ({ ...s, setsElementsC: e.target.value }))}
                  placeholder={pick('Ex.: 4, 6, 7, 8', 'e.g., 4, 6, 7, 8')}
                  className="w-full p-1.5 rounded border font-mono text-xs"
                  style={surfaceInputStyle}
                />
              </div>
            )}

            <div>
              <label className="block mb-1" htmlFor="sets-el-u">
                {pick(
                  `Outros elementos em ${spec.setsUniverseLabel || 'U'} (fora de ${lblA}, ${lblB}${count === 3 ? `, ${lblC}` : ''})`,
                  `Other elements in ${spec.setsUniverseLabel || 'U'} (outside ${lblA}, ${lblB}${count === 3 ? `, ${lblC}` : ''})`
                )}
              </label>
              <input
                id="sets-el-u"
                type="text"
                value={spec.setsElementsU ?? ''}
                onChange={(e) => onChange((s) => ({ ...s, setsElementsU: e.target.value }))}
                placeholder={pick('Ex.: 9, 10', 'e.g., 9, 10')}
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
