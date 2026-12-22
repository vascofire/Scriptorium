import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
} from 'lucide-react';
import {
  buildManziniTranscriptionTableHtml,
  calculateSampleSize,
  MANZINI_TRANSCRIPTION_CONVENTIONS,
  type ConfidenceLevel,
} from '../../utils/onda2Toolkit';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface DataToolsBlockProps {
  onInsertHtml?: (html: string) => void;
}

export const DataToolsBlock: React.FC<DataToolsBlockProps> = ({ onInsertHtml }) => {
  const { pick } = useUiLocale();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'sample' | 'transcription'>('sample');

  // Sample size inputs (blank population => infinite population)
  const [populationRaw, setPopulationRaw] = useState('');
  const [confidence, setConfidence] = useState<ConfidenceLevel>(95);
  const [marginRaw, setMarginRaw] = useState('5');
  const [proportionRaw, setProportionRaw] = useState('50');
  const [insertedKind, setInsertedKind] = useState<'sample' | 'table' | null>(null);

  const sampleResult = useMemo(() => {
    const popParsed = populationRaw.trim() === '' ? null : Number(populationRaw.replace(',', '.'));
    const marginParsed = Number(marginRaw.replace(',', '.'));
    const propParsed = proportionRaw.trim() === '' ? 50 : Number(proportionRaw.replace(',', '.'));
    return calculateSampleSize({
      populationSize: popParsed !== null && Number.isFinite(popParsed) ? popParsed : null,
      confidenceLevel: confidence,
      marginOfErrorPct: marginParsed,
      proportionPct: propParsed,
    });
  }, [populationRaw, confidence, marginRaw, proportionRaw]);

  const handleInsertSample = () => {
    if (!onInsertHtml || !sampleResult.valid) return;
    onInsertHtml(sampleResult.methodologyHtml);
    setInsertedKind('sample');
    window.setTimeout(() => setInsertedKind(null), 1800);
  };

  const handleInsertTable = () => {
    if (!onInsertHtml) return;
    onInsertHtml(buildManziniTranscriptionTableHtml());
    setInsertedKind('table');
    window.setTimeout(() => setInsertedKind(null), 1800);
  };

  return (
    <div
      className="rounded border overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-[13.5px] font-semibold text-[var(--text-ink)] cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <Calculator className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {pick('Calculadora de Amostra & Transcrição', 'Sample Size & Transcription')}
          </span>
        </span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className="p-2.5 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Switcher */}
          <div className="grid grid-cols-2 gap-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'sample'}
              onClick={() => setTab('sample')}
              className="px-2 py-1 rounded border text-[13.5px] font-semibold cursor-pointer"
              style={{
                backgroundColor: tab === 'sample' ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                borderColor: tab === 'sample' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                color: tab === 'sample' ? '#FFFFFF' : 'var(--text-ink)',
              }}
            >
              {pick('Amostra (Cochran)', 'Sample Size')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'transcription'}
              onClick={() => setTab('transcription')}
              className="px-2 py-1 rounded border text-[13.5px] font-semibold cursor-pointer"
              style={{
                backgroundColor:
                  tab === 'transcription' ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                borderColor:
                  tab === 'transcription' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                color: tab === 'transcription' ? '#FFFFFF' : 'var(--text-ink)',
              }}
            >
              {pick('Transcrição (Manzini)', 'Transcription')}
            </button>
          </div>

          {tab === 'sample' ? (
            <div className="space-y-2 text-[13.5px]">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="samplePopInput" className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5">
                    {pick('População N (vazio = infinita)', 'Population N (blank = infinite)')}
                  </label>
                  <input
                    id="samplePopInput"
                    type="number"
                    min="1"
                    value={populationRaw}
                    onChange={(e) => setPopulationRaw(e.target.value)}
                    placeholder={pick('ex.: 1000', 'e.g. 1000')}
                    className="w-full p-1.5 rounded border text-[14px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="sampleConfSelect" className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5">
                    {pick('Confiança', 'Confidence')}
                  </label>
                  <select
                    id="sampleConfSelect"
                    value={confidence}
                    onChange={(e) => setConfidence(Number(e.target.value) as ConfidenceLevel)}
                    className="w-full p-1.5 rounded border text-[14px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <option value={90}>90% (Z = 1,645)</option>
                    <option value={95}>95% (Z = 1,96)</option>
                    <option value={99}>99% (Z = 2,576)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sampleMarginInput" className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5">
                    {pick('Margem de erro (%)', 'Margin of error (%)')}
                  </label>
                  <input
                    id="sampleMarginInput"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="49"
                    value={marginRaw}
                    onChange={(e) => setMarginRaw(e.target.value)}
                    className="w-full p-1.5 rounded border text-[14px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="samplePropInput" className="block text-[13px] font-medium text-[var(--text-muted)] mb-0.5">
                    {pick('Proporção p (%)', 'Proportion p (%)')}
                  </label>
                  <input
                    id="samplePropInput"
                    type="number"
                    min="1"
                    max="99"
                    value={proportionRaw}
                    onChange={(e) => setProportionRaw(e.target.value)}
                    className="w-full p-1.5 rounded border text-[14px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
              </div>

              {sampleResult.valid ? (
                <div
                  className="rounded border p-2 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                      {pick('Amostra mínima recomendada', 'Recommended minimum sample')}
                    </span>
                    <span className="text-sm font-bold text-[var(--accent-ink)]">
                      n = {sampleResult.sampleSize}
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--text-muted)]">
                    {sampleResult.formulaSummary}
                  </p>
                  {onInsertHtml && (
                    <button
                      type="button"
                      onClick={handleInsertSample}
                      className="px-2.5 py-1 rounded border text-[13.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor:
                          insertedKind === 'sample' ? 'var(--ok-ink)' : 'var(--bg-surface)',
                        borderColor:
                          insertedKind === 'sample' ? 'var(--ok-ink)' : 'var(--accent-ink)',
                        color: insertedKind === 'sample' ? '#FFFFFF' : 'var(--accent-ink)',
                      }}
                    >
                      {insertedKind === 'sample' ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>{pick('Inserido', 'Inserted')}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          <span>{pick('Inserir na Metodologia', 'Insert into Methodology')}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[13.5px]" style={{ color: 'var(--danger-ink)' }}>
                  {sampleResult.errorMessage}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2 text-[13.5px]">
              <p className="text-[13px] text-[var(--text-muted)] leading-snug">
                {pick(
                  'Convenções de Marcuschi (1986) e Manzini (2006). Anonimize sempre os entrevistados com siglas (P1, P2, P3…) para ética na publicação.',
                  'Marcuschi (1986) & Manzini (2006) conventions. Always anonymize interviewees (P1, P2, P3…) for ethical reporting.'
                )}
              </p>
              <div
                className="rounded border overflow-hidden"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderBottom: '1px solid var(--border-hairline)',
                      }}
                    >
                      <th className="text-left px-1.5 py-1 font-semibold">{pick('Sinal', 'Symbol')}</th>
                      <th className="text-left px-1.5 py-1 font-semibold">{pick('Uso', 'Meaning')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MANZINI_TRANSCRIPTION_CONVENTIONS.map((c) => (
                      <tr
                        key={c.symbol}
                        style={{ borderBottom: '1px solid var(--border-hairline)' }}
                      >
                        <td className="px-1.5 py-1 font-mono font-semibold text-[var(--accent-ink)] whitespace-nowrap align-top">
                          {c.symbol}
                        </td>
                        <td className="px-1.5 py-1 text-[var(--text-ink)] leading-snug">
                          {c.meaning}
                          <span className="block text-[12.5px] text-[var(--text-muted)] italic">
                            {c.example}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {onInsertHtml && (
                <button
                  type="button"
                  onClick={handleInsertTable}
                  className="px-2.5 py-1 rounded border text-[13.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor:
                      insertedKind === 'table' ? 'var(--ok-ink)' : 'var(--bg-elevated)',
                    borderColor:
                      insertedKind === 'table' ? 'var(--ok-ink)' : 'var(--accent-ink)',
                    color: insertedKind === 'table' ? '#FFFFFF' : 'var(--accent-ink)',
                  }}
                >
                  {insertedKind === 'table' ? (
                    <>
                      <Check className="w-3 h-3" aria-hidden="true" />
                      <span>{pick('Quadro inserido', 'Table inserted')}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>{pick('Inserir quadro', 'Insert table')}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
