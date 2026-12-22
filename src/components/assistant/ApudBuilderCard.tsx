import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Link2,
  Plus,
} from 'lucide-react';
import type { CitationStyleId, CslReference } from '../../types/editor';
import {
  formatApudCitation,
  type ApudKind,
  type ApudMode,
} from '../../utils/onda3Rigour';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface ApudBuilderCardProps {
  styleId: CitationStyleId;
  library: CslReference[];
  onInsertHtml: (html: string) => void;
}

function getPrimarySurname(ref: CslReference): string {
  const first = ref.authors?.[0];
  if (!first) return ref.citeKey;
  if (first.family) {
    if (ref.authors.length >= 3) return `${first.family} et al.`;
    if (ref.authors.length === 2 && ref.authors[1].family) {
      return `${first.family} & ${ref.authors[1].family}`;
    }
    return first.family;
  }
  return first.literal || ref.citeKey;
}

export const ApudBuilderCard: React.FC<ApudBuilderCardProps> = ({
  styleId,
  library,
  onInsertHtml,
}) => {
  const { pick } = useUiLocale();
  const [open, setOpen] = useState(false);
  const [originalAuthor, setOriginalAuthor] = useState('');
  const [originalYear, setOriginalYear] = useState('');
  const [originalPage, setOriginalPage] = useState('');
  const [sourceAuthor, setSourceAuthor] = useState('');
  const [sourceYear, setSourceYear] = useState('');
  const [sourcePage, setSourcePage] = useState('');
  const [mode, setMode] = useState<ApudMode>('parenthetical');
  const [kind, setKind] = useState<ApudKind>('indirect');
  const [copied, setCopied] = useState(false);
  const [inserted, setInserted] = useState(false);

  const result = useMemo(
    () =>
      formatApudCitation({
        originalAuthor,
        originalYear,
        originalPage,
        sourceAuthor,
        sourceYear,
        sourcePage,
        styleId,
        mode,
        kind,
      }),
    [originalAuthor, originalYear, originalPage, sourceAuthor, sourceYear, sourcePage, styleId, mode, kind]
  );

  const handlePickFromLibrary = (citeKey: string) => {
    const found = library.find((r) => r.citeKey === citeKey);
    if (!found) return;
    setSourceAuthor(getPrimarySurname(found));
    setSourceYear(found.issuedYear || '');
  };

  const handleCopy = async () => {
    if (!result.ready) return;
    try {
      await navigator.clipboard.writeText(result.formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleInsert = () => {
    if (!result.ready) return;
    onInsertHtml(result.html);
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
          <Link2 className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[14px] text-[var(--text-ink)] truncate">
            {pick('Construtor de Citação (apud)', 'Secondary Citation Builder (apud)')}
          </span>
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2.5 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[13px] text-[var(--text-subtle)] leading-snug">
            {result.ruleLabel}
          </p>

          {/* Mode & Kind toggles */}
          <div className="grid grid-cols-2 gap-1.5">
            <div
              className="flex rounded border overflow-hidden"
              style={{ borderColor: 'var(--border-hairline)' }}
              role="group"
              aria-label={pick('Posição da citação apud', 'Secondary citation style')}
            >
              {(['parenthetical', 'narrative'] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMode(m)}
                    className="flex-1 py-1 text-[13px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                      color: active ? '#FFFFFF' : 'var(--text-muted)',
                    }}
                  >
                    {m === 'parenthetical'
                      ? pick('Parentética', 'Parenthetical')
                      : pick('Narrativa', 'Narrative')}
                  </button>
                );
              })}
            </div>
            <div
              className="flex rounded border overflow-hidden"
              style={{ borderColor: 'var(--border-hairline)' }}
              role="group"
              aria-label={pick('Tipo de citação apud', 'Quote type')}
            >
              {(['indirect', 'direct'] as const).map((k) => {
                const active = kind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setKind(k)}
                    className="flex-1 py-1 text-[13px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                      color: active ? '#FFFFFF' : 'var(--text-muted)',
                    }}
                  >
                    {k === 'indirect' ? pick('Indireta', 'Indirect') : pick('Direta', 'Direct')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Original source (not directly read) */}
          <div className="space-y-1">
            <span className="text-[13px] font-semibold text-[var(--text-ink)]">
              {pick('1. Autor original (não lido diretamente)', '1. Original author (not read directly)')}
            </span>
            <div className="flex gap-1.5">
              <input
                id="apudOrigAuthor"
                type="text"
                value={originalAuthor}
                onChange={(e) => setOriginalAuthor(e.target.value)}
                aria-label={pick('Apelido do autor original', 'Original author surname')}
                placeholder={pick('Ex.: Cunha', 'E.g.: Cunha')}
                className="min-w-0 flex-1 rounded border px-2 py-1 text-[14px] focus:outline-none focus:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
              <input
                id="apudOrigYear"
                type="text"
                value={originalYear}
                onChange={(e) => setOriginalYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                aria-label={pick('Ano da obra original', 'Original year')}
                placeholder="2019"
                className="w-16 shrink-0 rounded border px-1.5 py-1 text-[14px] font-code text-center focus:outline-none focus:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
              {kind === 'direct' && (
                <input
                  id="apudOrigPage"
                  type="text"
                  value={originalPage}
                  onChange={(e) => setOriginalPage(e.target.value)}
                  aria-label={pick('Página original', 'Original page')}
                  placeholder="p."
                  className="w-14 shrink-0 rounded border px-1.5 py-1 text-[14px] font-code text-center focus:outline-none focus:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
              )}
            </div>
          </div>

          {/* Secondary source (actually read) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--text-ink)]">
                {pick('2. Obra lida (que citou o autor acima)', '2. Source read (citing the above)')}
              </span>
              {library.length > 0 && (
                <select
                  aria-label={pick('Preencher obra lida da biblioteca', 'Pick source from library')}
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handlePickFromLibrary(e.target.value);
                  }}
                  className="max-w-[130px] text-[13px] rounded border px-1 py-0.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  <option value="">{pick('Da biblioteca…', 'From library…')}</option>
                  {library.map((ref) => (
                    <option key={ref.id} value={ref.citeKey}>
                      @{ref.citeKey}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex gap-1.5">
              <input
                id="apudSrcAuthor"
                type="text"
                value={sourceAuthor}
                onChange={(e) => setSourceAuthor(e.target.value)}
                aria-label={pick('Apelido do autor lido', 'Source read author surname')}
                placeholder={pick('Ex.: Oliveira', 'E.g.: Oliveira')}
                className="min-w-0 flex-1 rounded border px-2 py-1 text-[14px] focus:outline-none focus:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
              <input
                id="apudSrcYear"
                type="text"
                value={sourceYear}
                onChange={(e) => setSourceYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                aria-label={pick('Ano da obra lida', 'Source read year')}
                placeholder="2020"
                className="w-16 shrink-0 rounded border px-1.5 py-1 text-[14px] font-code text-center focus:outline-none focus:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
              {kind === 'direct' && (
                <input
                  id="apudSrcPage"
                  type="text"
                  value={sourcePage}
                  onChange={(e) => setSourcePage(e.target.value)}
                  aria-label={pick('Página da obra lida', 'Source read page')}
                  placeholder="p."
                  className="w-14 shrink-0 rounded border px-1.5 py-1 text-[14px] font-code text-center focus:outline-none focus:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
              )}
            </div>
          </div>

          {/* Preview & actions */}
          {result.ready ? (
            <div
              className="rounded border p-2 space-y-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent-ink)',
              }}
            >
              <code className="block font-code text-[14px] font-semibold text-[var(--text-ink)] break-words">
                {result.formatted}
              </code>
              {result.missingPageWarning && (
                <p className="flex items-start gap-1 text-[13px] text-[var(--warn-ink)] leading-snug">
                  <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{result.missingPageWarning}</span>
                </p>
              )}
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 py-1 px-2 rounded border text-[13.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer hover:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: copied ? 'var(--ok-ink)' : 'var(--bg-elevated)',
                    borderColor: copied ? 'var(--ok-ink)' : 'var(--border-hairline)',
                    color: copied ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Copiado', 'Copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Copiar', 'Copy')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleInsert}
                  className="flex-1 py-1 px-2 rounded border text-[13.5px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                    borderColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                    color: '#FFFFFF',
                  }}
                >
                  {inserted ? (
                    <>
                      <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Inserido', 'Inserted')}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Inserir no cursor', 'Insert at cursor')}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[12.5px] text-[var(--text-subtle)] leading-snug">
                {result.referenceReminder}
              </p>
            </div>
          ) : (
            <p className="text-[13px] text-[var(--text-subtle)] leading-snug">
              {result.referenceReminder}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
