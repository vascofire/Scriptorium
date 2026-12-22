import React, { useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { buildTheoreticalChapterDraft } from '../../utils/onda3Rigour';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface ChapterScaffoldCardProps {
  onInsertHtml: (html: string) => void;
}

export const ChapterScaffoldCard: React.FC<ChapterScaffoldCardProps> = ({
  onInsertHtml,
}) => {
  const { pick } = useUiLocale();
  const [open, setOpen] = useState(false);
  const [concept, setConcept] = useState('');
  const [authorA, setAuthorA] = useState('');
  const [authorB, setAuthorB] = useState('');
  const [inserted, setInserted] = useState(false);

  const draft = useMemo(
    () => buildTheoreticalChapterDraft({ concept, authorA, authorB }),
    [concept, authorA, authorB]
  );

  const handleInsert = () => {
    if (!draft.ready) return;
    onInsertHtml(draft.html);
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1800);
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
          <BookOpen className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[14px] text-[var(--text-ink)] truncate">
            {pick('Esqueleto de Subtítulo (4 Blocos Dialógicos)', '4-Block Chapter Scaffold')}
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
          className="px-3 pb-3 pt-2.5 border-t space-y-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[13px] text-[var(--text-subtle)] leading-snug">
            {pick(
              'Meta prática: 200–750 palavras por subtítulo — tópico frasal, Autor A, diálogo com Autor B e ponte final.',
              'Practical target: 200–750 words per subsection — topic sentence, Author A, dialogue with Author B, and closing bridge.'
            )}
          </p>

          <input
            id="chapterConceptInput"
            type="text"
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            aria-label={pick('Conceito ou título do subtítulo', 'Subsection concept or title')}
            placeholder={pick('Conceito central (ex.: Mobilidade Ativa)', 'Core concept (e.g. Active Mobility)')}
            className="w-full rounded border px-2 py-1 text-[14px] focus:outline-none focus:border-[var(--accent-ink)]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />

          <div className="grid grid-cols-2 gap-1.5">
            <input
              id="chapterAuthorAInput"
              type="text"
              value={authorA}
              onChange={(e) => setAuthorA(e.target.value)}
              aria-label={pick('Autor A (opcional)', 'Author A (optional)')}
              placeholder={pick('Autor A (ex.: Gehl, 2013)', 'Author A (optional)')}
              className="w-full rounded border px-2 py-1 text-[13.5px] focus:outline-none focus:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
            <input
              id="chapterAuthorBInput"
              type="text"
              value={authorB}
              onChange={(e) => setAuthorB(e.target.value)}
              aria-label={pick('Autor B (opcional)', 'Author B (optional)')}
              placeholder={pick('Autor B (ex.: Ascher, 2010)', 'Author B (optional)')}
              className="w-full rounded border px-2 py-1 text-[13.5px] focus:outline-none focus:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          {draft.ready && (
            <div className="space-y-1.5">
              <div className="space-y-1">
                {draft.previewBlocks.map((b) => (
                  <div
                    key={b.step}
                    className="rounded border px-2 py-1.5 text-[13px] leading-snug"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <strong className="text-[var(--accent-ink)]">
                      {b.step}. {b.label}:
                    </strong>{' '}
                    <span className="text-[var(--text-muted)]">{b.text}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleInsert}
                className="w-full py-1.5 px-2.5 rounded border text-[13.5px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                  borderColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                  color: '#FFFFFF',
                }}
              >
                {inserted ? (
                  <>
                    <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{pick('Esqueleto inserido', 'Scaffold inserted')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{pick('Inserir esqueleto no cursor', 'Insert scaffold at cursor')}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
