import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitCompareArrows,
} from 'lucide-react';
import { compareParaphraseSimilarity } from '../../utils/onda2Toolkit';
import { useUiLocale } from '../../contexts/UiLocaleContext';

export const ParaphraseCheckCard: React.FC = () => {
  const { pick } = useUiLocale();
  const [open, setOpen] = useState(false);
  const [sourceText, setSourceText] = useState('');
  const [draftText, setDraftText] = useState('');

  const result = useMemo(
    () => compareParaphraseSimilarity(sourceText, draftText),
    [sourceText, draftText]
  );

  const riskLabel =
    result.riskLevel === 'high'
      ? pick('Risco alto', 'High risk')
      : result.riskLevel === 'moderate'
      ? pick('Moderado', 'Moderate')
      : result.riskLevel === 'low'
      ? pick('Baixo', 'Low')
      : '';

  const riskColor =
    result.riskLevel === 'high'
      ? 'var(--danger-ink)'
      : result.riskLevel === 'moderate'
      ? 'var(--warn-ink)'
      : 'var(--ok-ink)';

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
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-[10.5px] font-semibold text-[var(--text-ink)] cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <GitCompareArrows className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {pick('Comparador de Paráfrase (Anti-Plágio)', 'Paraphrase Checker (Anti-Plagiarism)')}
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
          className="p-2.5 border-t space-y-2 text-[10.5px]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <label htmlFor="paraphraseSourceInput" className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5">
              {pick('Trecho original do autor', 'Original source excerpt')}
            </label>
            <textarea
              id="paraphraseSourceInput"
              rows={2}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder={pick('Cole aqui o trecho da fonte…', 'Paste the original quote here…')}
              className="w-full p-1.5 rounded border text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>

          <div>
            <label htmlFor="paraphraseDraftInput" className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5">
              {pick('Minha paráfrase', 'My paraphrase')}
            </label>
            <textarea
              id="paraphraseDraftInput"
              rows={2}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={pick('Escreva com as suas próprias palavras…', 'Write it in your own words…')}
              className="w-full p-1.5 rounded border text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>

          {result.riskLevel === 'empty' ? (
            <p className="text-[10px] text-[var(--text-muted)] leading-snug">{result.message}</p>
          ) : (
            <div
              className="rounded border p-2 space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: riskColor,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: riskColor }}
                >
                  {result.riskLevel === 'low' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{riskLabel}</span>
                </span>
                <span className="text-[10.5px] font-semibold text-[var(--text-ink)]">
                  {result.trigramOverlapPct}% {pick('sobreposição', 'overlap')}
                </span>
              </div>
              <p className="text-[10px] text-[var(--text-ink)] leading-snug">{result.message}</p>
              {result.sharedPhrases.length > 0 && (
                <div className="text-[10px] text-[var(--text-muted)] space-y-0.5 pt-0.5">
                  <span className="font-semibold text-[var(--text-ink)] block">
                    {pick('Trechos literais repetidos:', 'Repeated literal phrases:')}
                  </span>
                  {result.sharedPhrases.map((phrase, idx) => (
                    <div key={idx} className="italic">
                      “{phrase}”
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
