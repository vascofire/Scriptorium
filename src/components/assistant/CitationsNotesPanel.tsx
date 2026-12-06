import React, { useMemo, useState } from 'react';
import { AlertCircle, BookMarked, FilePlus2, Plus, StickyNote, Trash2 } from 'lucide-react';
import { CITATION_STYLES_META } from '../../data/academicCatalog';
import type {
  CitationStyleId,
  CslReference,
  ReadingNoteCard,
  ReadingNoteKind,
} from '../../types/editor';
import {
  formatBibliographyEntryHtml,
  formatInlineCitation,
  sortBibliography,
  validateCitations,
} from '../../utils/citations';

interface CitationsNotesPanelProps {
  docHtml: string;
  citations: CslReference[];
  citationStyle: CitationStyleId;
  readingNotes: ReadingNoteCard[];
  onChangeStyle: (style: CitationStyleId) => void;
  onOpenCitationModal: () => void;
  onInsertCitation: (params: {
    ref: CslReference;
    mode: 'parenthetical' | 'narrative';
    locator?: string;
  }) => void;
  onInsertHtml: (html: string) => void;
  onAddNote: (note: ReadingNoteCard) => void;
  onDeleteNote: (id: string) => void;
}

export const CitationsNotesPanel: React.FC<CitationsNotesPanelProps> = ({
  docHtml,
  citations,
  citationStyle,
  readingNotes,
  onChangeStyle,
  onOpenCitationModal,
  onInsertCitation,
  onInsertHtml,
  onAddNote,
  onDeleteNote,
}) => {
  const [sub, setSub] = useState<'bib' | 'fichamento'>('bib');
  const [noteKey, setNoteKey] = useState(citations[0]?.citeKey || '');
  const [noteKind, setNoteKind] = useState<ReadingNoteKind>('parafrase');
  const [notePage, setNotePage] = useState('');
  const [noteQuote, setNoteQuote] = useState('');
  const [noteComment, setNoteComment] = useState('');

  const styleMeta = CITATION_STYLES_META.find((s) => s.id === citationStyle) || CITATION_STYLES_META[0];
  const auditIssues = useMemo(() => validateCitations(docHtml, citations), [docHtml, citations]);
  const sortedRefs = useMemo(() => sortBibliography(citations, citationStyle, []), [citations, citationStyle]);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteKey || !noteQuote.trim()) return;
    onAddNote({
      id: `note-${Date.now()}`,
      citeKey: noteKey,
      kind: noteKind,
      page: notePage.trim() || undefined,
      quoteText: noteQuote.trim(),
      comment: noteComment.trim(),
      tags: [],
      createdAt: Date.now(),
    });
    setNoteQuote('');
    setNoteComment('');
    setNotePage('');
  };

  const handleInsertNoteIntoDoc = (note: ReadingNoteCard) => {
    const ref = citations.find((c) => c.citeKey === note.citeKey);
    const citeLabel = ref
      ? formatInlineCitation(ref, {
          style: citationStyle,
          mode: 'parenthetical',
          locator: note.page ? `p. ${note.page}` : undefined,
        })
      : `(@${note.citeKey})`;
    const html =
      note.kind === 'citacao-direta' && note.quoteText.split(/\s+/).length >= 40
        ? `<blockquote class="long-quote"><p>${note.quoteText} <span data-type="citation" data-cite-key="${note.citeKey}" data-mode="parenthetical" data-locator="${note.page || ''}">${citeLabel}</span></p></blockquote>`
        : `<p>${note.kind === 'citacao-direta' ? `"${note.quoteText}"` : note.quoteText} <span data-type="citation" data-cite-key="${note.citeKey}" data-mode="parenthetical" data-locator="${note.page || ''}">${citeLabel}</span>${note.comment ? ` ${note.comment}` : ''}</p>`;
    onInsertHtml(html);
  };

  const handleInsertBibliographyBlock = () => {
    if (sortedRefs.length === 0) return;
    const rows = sortedRefs
      .map((r, i) => `<p>${formatBibliographyEntryHtml(r, citationStyle, i + 1)}</p>`)
      .join('');
    onInsertHtml(`<h2>Referências</h2>\n${rows}`);
  };

  return (
    <div className="space-y-3 text-xs">
      {/* Citation Style & Manager CTA */}
      <div
        className="p-3 rounded-lg border space-y-2"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold flex items-center gap-1.5">
            <BookMarked className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            Norma de Citação
          </span>
          <button
            type="button"
            onClick={onOpenCitationModal}
            className="px-2.5 py-1 rounded text-[11px] font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            + Biblioteca / DOI / BibTeX
          </button>
        </div>

        <select
          value={citationStyle}
          onChange={(e) => onChangeStyle(e.target.value as CitationStyleId)}
          className="w-full p-1.5 rounded border text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          {CITATION_STYLES_META.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <div className="text-[11px] text-[var(--text-muted)]">
          {styleMeta.keyRuleSummary}
          <div className="mt-1 font-code text-[10.5px] text-[var(--text-subtle)]">
            Ex.: {styleMeta.parentheticalExample} · {styleMeta.narrativeExample}
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 border-b pb-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() => setSub('bib')}
          className="px-2.5 py-1 rounded font-medium cursor-pointer"
          style={{
            backgroundColor: sub === 'bib' ? 'var(--accent-soft)' : 'transparent',
            color: sub === 'bib' ? 'var(--accent-ink)' : 'var(--text-muted)',
          }}
        >
          Referências ({citations.length})
        </button>
        <button
          type="button"
          onClick={() => setSub('fichamento')}
          className="px-2.5 py-1 rounded font-medium cursor-pointer"
          style={{
            backgroundColor: sub === 'fichamento' ? 'var(--accent-soft)' : 'transparent',
            color: sub === 'fichamento' ? 'var(--accent-ink)' : 'var(--text-muted)',
          }}
        >
          Fichamento ({readingNotes.length})
        </button>
      </div>

      {sub === 'bib' && (
        <div className="space-y-2.5">
          {auditIssues.length > 0 && (
            <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 space-y-1">
              <div className="font-semibold flex items-center gap-1 text-[11px]">
                <AlertCircle className="w-3.5 h-3.5" /> Auditoria de Citações ({auditIssues.length})
              </div>
              {auditIssues.slice(0, 4).map((iss) => (
                <div key={iss.id} className="text-[11px]">
                  • {iss.title}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            {sortedRefs.map((ref, idx) => (
              <div
                key={ref.id}
                className="p-2.5 rounded border space-y-1.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div
                  className="text-[11px] leading-snug"
                  dangerouslySetInnerHTML={{
                    __html: formatBibliographyEntryHtml(ref, citationStyle, idx + 1),
                  }}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInsertCitation({ ref, mode: 'parenthetical' })}
                    className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    + Parentética
                  </button>
                  <button
                    type="button"
                    onClick={() => onInsertCitation({ ref, mode: 'narrative' })}
                    className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    + Narrativa
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleInsertBibliographyBlock}
            className="w-full py-1.5 px-3 rounded border font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <FilePlus2 className="w-3.5 h-3.5" /> Inserir Secção de Referências no Editor
          </button>
        </div>
      )}

      {sub === 'fichamento' && (
        <div className="space-y-3">
          <form
            onSubmit={handleSaveNote}
            className="p-2.5 rounded-lg border space-y-2"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="font-semibold flex items-center gap-1.5">
              <StickyNote className="w-3.5 h-3.5 text-[var(--accent-ink)]" /> Nova Ficha de Leitura
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={noteKey}
                onChange={(e) => setNoteKey(e.target.value)}
                className="p-1.5 rounded border text-xs"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                {citations.map((c) => (
                  <option key={c.id} value={c.citeKey}>
                    @{c.citeKey}
                  </option>
                ))}
              </select>
              <div className="flex gap-1">
                <select
                  value={noteKind}
                  onChange={(e) => setNoteKind(e.target.value as ReadingNoteKind)}
                  className="flex-1 p-1.5 rounded border text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <option value="parafrase">Paráfrase</option>
                  <option value="citacao-direta">Citação Direta</option>
                  <option value="comentario">Comentário</option>
                </select>
                <input
                  type="text"
                  value={notePage}
                  onChange={(e) => setNotePage(e.target.value)}
                  placeholder="p."
                  className="w-12 p-1.5 rounded border text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>
            <textarea
              rows={2}
              value={noteQuote}
              onChange={(e) => setNoteQuote(e.target.value)}
              placeholder="Ideia ou excerto fiel da obra…"
              className="w-full p-1.5 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />
            <input
              type="text"
              value={noteComment}
              onChange={(e) => setNoteComment(e.target.value)}
              placeholder="Ligação com a sua tese (opcional)"
              className="w-full p-1.5 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />
            <button
              type="submit"
              className="w-full py-1.5 rounded font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Guardar Ficha
            </button>
          </form>

          <div className="space-y-1.5">
            {readingNotes.map((n) => (
              <div
                key={n.id}
                className="p-2.5 rounded border space-y-1"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--accent-ink)]">
                  <span>
                    @{n.citeKey} {n.page ? `· p. ${n.page}` : ''} ({n.kind})
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n.id)}
                    className="text-[var(--danger-ink)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px]">{n.quoteText}</p>
                {n.comment && <p className="text-[10.5px] text-[var(--text-muted)] italic">{n.comment}</p>}
                <button
                  type="button"
                  onClick={() => handleInsertNoteIntoDoc(n)}
                  className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:border-[var(--accent-ink)]"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  Inserir no Texto com Citação
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
