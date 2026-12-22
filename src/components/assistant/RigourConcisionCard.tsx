import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Scissors,
} from 'lucide-react';
import { analyzeConcision, auditDocumentRigour } from '../../utils/onda3Rigour';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface RigourConcisionCardProps {
  docHtml: string;
  libraryCount: number;
  onJumpToParagraph: (paragraphIndex: number) => void;
  onInsertHtml?: (html: string) => void;
}

export const RigourConcisionCard: React.FC<RigourConcisionCardProps> = ({
  docHtml,
  libraryCount,
  onJumpToParagraph,
  onInsertHtml,
}) => {
  const { pick } = useUiLocale();
  const [open, setOpen] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [inserted, setInserted] = useState(false);

  const report = useMemo(
    () => auditDocumentRigour(docHtml, libraryCount),
    [docHtml, libraryCount]
  );

  const concision = useMemo(() => analyzeConcision(draftText), [draftText]);

  const alertTotal =
    report.orphanCitations.length +
    report.lengthAlerts.length +
    (report.readingRatioStatus === 'low' ? 1 : 0) +
    (report.apudWarning ? 1 : 0);

  const handleLoadLongestParagraph = () => {
    const mainHtml =
      docHtml.split(/<h[1-3][^>]*>\s*(?:\d+[.\s-]*)?(?:refer[eê]ncias|bibliografia|references)\b/i)[0] ||
      docHtml;
    const matches = mainHtml.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
    let best = '';
    for (const m of matches) {
      const plain = m
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (plain.length > best.length) best = plain;
    }
    if (best) setDraftText(best);
  };

  const handleInsertTightened = () => {
    if (!onInsertHtml || !concision.tightenedText) return;
    const escaped = concision.tightenedText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    onInsertHtml(`<p>${escaped}</p>`);
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1600);
  };

  return (
    <section
      className="rounded-lg border overflow-hidden text-sm"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Scissors className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[14px] text-[var(--text-ink)] truncate">
            {pick('Concisão, Fontes & Citações Órfãs', 'Concision, Sources & Orphan Quotes')}
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span
            className="font-code text-[13px] tabular-nums"
            style={{ color: alertTotal > 0 ? 'var(--warn-ink)' : 'var(--ok-ink)' }}
          >
            {alertTotal > 0 ? `${alertTotal} alerta(s)` : 'OK'}
          </span>
          {open ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2.5 border-t space-y-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Reading Ratio Benchmark */}
          <div
            className="rounded border p-2 space-y-0.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor:
                report.readingRatioStatus === 'low' ? 'var(--warn-ink)' : 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--text-ink)]">
              {report.readingRatioStatus === 'low' ? (
                <AlertTriangle className="w-3 h-3 text-[var(--warn-ink)] shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-3 h-3 text-[var(--ok-ink)] shrink-0" aria-hidden="true" />
              )}
              <span>{pick('Densidade bibliográfica (5–10 fontes / 1.000 pal.)', 'Source density (5–10 / 1,000 words)')}</span>
            </div>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug">
              {report.readingRatioMessage}
            </p>
          </div>

          {/* Apud warning */}
          {report.apudWarning && (
            <div
              className="rounded border p-2 flex items-start gap-1.5 text-[13px] leading-snug"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--warn-ink)',
                color: 'var(--warn-ink)',
              }}
            >
              <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{report.apudWarning}</span>
            </div>
          )}

          {/* Orphan citations */}
          <div className="space-y-1">
            <div className="text-[13.5px] font-semibold text-[var(--text-ink)]">
              {pick(
                `Citações órfãs (sem comentário próprio) · ${report.orphanCitations.length}`,
                `Orphan citations (no authorial analysis) · ${report.orphanCitations.length}`
              )}
            </div>
            {report.orphanCitations.length === 0 ? (
              <p className="text-[13px] text-[var(--ok-ink)]">
                {pick(
                  'Nenhum parágrafo encerra abruptamente em citação sem análise.',
                  'No paragraphs end abruptly on an unanalysed citation.'
                )}
              </p>
            ) : (
              <ul className="space-y-1">
                {report.orphanCitations.map((item) => (
                  <li key={`orph-${item.paragraphIndex}`}>
                    <button
                      type="button"
                      onClick={() => onJumpToParagraph(item.paragraphIndex)}
                      className="w-full text-left rounded border px-2 py-1.5 hover:border-[var(--accent-ink)] cursor-pointer transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <span className="font-code text-[12.5px] text-[var(--accent-ink)] font-semibold">
                        ¶{item.paragraphIndex + 1} · {pick('Ir para parágrafo', 'Jump to paragraph')}
                      </span>
                      <span className="block text-[13px] text-[var(--text-muted)] truncate mt-0.5">
                        {item.excerpt}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Paragraph length alerts */}
          {report.lengthAlerts.length > 0 && (
            <div className="space-y-1">
              <div className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                {pick('Equilíbrio de parágrafos (meta ~100–280 pal.)', 'Paragraph balance (~100–280 words)')}
              </div>
              <ul className="space-y-1">
                {report.lengthAlerts.map((item) => (
                  <li key={`len-${item.paragraphIndex}`}>
                    <button
                      type="button"
                      onClick={() => onJumpToParagraph(item.paragraphIndex)}
                      className="w-full text-left rounded border px-2 py-1 flex items-center justify-between gap-2 hover:border-[var(--accent-ink)] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <span className="text-[13px] text-[var(--text-muted)] truncate">
                        <strong className="font-code text-[var(--text-ink)]">¶{item.paragraphIndex + 1}</strong>{' '}
                        {item.kind === 'long'
                          ? pick('Muito longo (divida em 2)', 'Too long (split in 2)')
                          : pick('Curto (desenvolva a ideia)', 'Short (develop idea)')}
                      </span>
                      <span className="font-code text-[12.5px] text-[var(--warn-ink)] shrink-0 tabular-nums">
                        {item.wordCount} pal.
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Concision 15-25% trim workshop */}
          <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                {pick('Oficina de concisão (corte de 15–25%)', 'Concision trim (15–25% cut)')}
              </span>
              <button
                type="button"
                onClick={handleLoadLongestParagraph}
                className="text-[13px] font-medium text-[var(--accent-ink)] hover:underline whitespace-nowrap cursor-pointer"
              >
                {pick('Carregar maior §', 'Load longest §')}
              </button>
            </div>
            <textarea
              id="concisionDraftInput"
              rows={3}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={pick(
                'Cole um parágrafo para detetar enchimentos e calcular a meta enxuta (-15% a -25%)…',
                'Paste a paragraph to detect filler phrases and compute a 15–25% trim target…'
              )}
              className="w-full rounded border px-2 py-1.5 text-[14px] leading-snug resize-y focus:outline-none focus:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />

            {concision.wordCount > 0 && (
              <div
                className="rounded border p-2 space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-[var(--text-muted)]">
                    {pick('Atual:', 'Current:')}{' '}
                    <strong className="font-code text-[var(--text-ink)]">{concision.wordCount} pal.</strong>
                  </span>
                  <span className="font-code text-[var(--accent-ink)] tabular-nums">
                    {pick('Meta:', 'Target:')} {concision.targetMinWords}–{concision.targetMaxWords} pal.
                  </span>
                </div>

                {concision.fillers.length > 0 ? (
                  <>
                    <div className="space-y-0.5 text-[13px]">
                      {concision.fillers.map((f, idx) => (
                        <div key={idx} className="text-[var(--text-muted)]">
                          <span className="text-[var(--warn-ink)] line-through">“{f.found}”</span>
                          {' → '}
                          <strong className="text-[var(--ok-ink)]">{f.suggestion}</strong>
                        </div>
                      ))}
                    </div>
                    <p className="text-[13px] text-[var(--text-ink)] leading-snug pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                      {concision.tightenedText}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-code text-[13px] text-[var(--ok-ink)] tabular-nums">
                        −{concision.savedWords} pal. (−{concision.savedPct}%)
                      </span>
                      {onInsertHtml && (
                        <button
                          type="button"
                          onClick={handleInsertTightened}
                          className="px-2 py-0.5 rounded border text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                            borderColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                            color: '#FFFFFF',
                          }}
                        >
                          {inserted ? (
                            <>
                              <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                              <span>{pick('Inserido', 'Inserted')}</span>
                            </>
                          ) : (
                            <span>{pick('Inserir versão enxuta', 'Insert trimmed')}</span>
                          )}
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-[13px] text-[var(--ok-ink)]">
                    {pick(
                      'Sem locuções de enchimento comuns detetadas. Ainda assim, tente cortar frases redundantes para atingir a meta acima.',
                      'No common filler phrases detected. You can still tighten redundant clauses to hit the target range.'
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
