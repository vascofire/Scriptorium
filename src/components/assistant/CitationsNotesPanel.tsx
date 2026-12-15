import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  FilePlus2,
  Pencil,
  Plus,
  ShieldCheck,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { CITATION_STYLES_META, getCslItemTypeMeta } from '../../data/academicCatalog';
import type {
  CitationStyleId,
  CslReference,
  ReadingNoteCard,
  ReadingNoteKind,
} from '../../types/editor';
import {
  computeCitationOrderIndexMap,
  extractCitedKeysFromHtml,
  findLibraryDuplicateGroups,
  formatBibliographyEntryHtml,
  formatInlineCitation,
  normalizeCitationLocator,
  sortBibliography,
  validateCitations,
  verifyDoiStatusAndRetraction,
} from '../../utils/citations';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { getLocalizedCslShortLabel } from '../../utils/i18n';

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
  onUpdateCitation?: (ref: CslReference) => void;
  onEditCitation?: (ref: CslReference) => void;
  onDeleteCitation?: (id: string) => void;
  onDeduplicateCitations?: () => void;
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
  onUpdateCitation,
  onEditCitation,
  onDeleteCitation,
  onDeduplicateCitations,
  onInsertHtml,
  onAddNote,
  onDeleteNote,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [sub, setSub] = useState<'bib' | 'fichamento'>('bib');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [noteKey, setNoteKey] = useState(citations[0]?.citeKey || '');
  const [noteKind, setNoteKind] = useState<ReadingNoteKind>('parafrase');
  const [notePage, setNotePage] = useState('');
  const [noteQuote, setNoteQuote] = useState('');
  const [noteComment, setNoteComment] = useState('');
  const [doiChecking, setDoiChecking] = useState(false);
  const [doiAuditSummary, setDoiAuditSummary] = useState<string | null>(null);
  const [quickLocators, setQuickLocators] = useState<Record<string, string>>({});

  const styleMeta = CITATION_STYLES_META.find((s) => s.id === citationStyle) || CITATION_STYLES_META[0];
  const citedOrderKeys = useMemo(() => extractCitedKeysFromHtml(docHtml), [docHtml]);
  const numericIndexMap = useMemo(
    () => computeCitationOrderIndexMap(citedOrderKeys),
    [citedOrderKeys]
  );
  const auditIssues = useMemo(() => validateCitations(docHtml, citations), [docHtml, citations]);
  const duplicateCount = useMemo(
    () =>
      findLibraryDuplicateGroups(citations).reduce(
        (acc, grp) => acc + grp.duplicates.length,
        0
      ),
    [citations]
  );
  const sortedRefs = useMemo(
    () => sortBibliography(citations, citationStyle, citedOrderKeys),
    [citations, citationStyle, citedOrderKeys]
  );

  const handleVerifyDois = async () => {
    const withDoi = citations.filter((r) => Boolean(r.doi && r.doi.trim()));
    if (withDoi.length === 0) {
      setDoiAuditSummary(
        pick(
          'Nenhuma referência nesta biblioteca possui DOI para verificar.',
          'No references in this library have a DOI to verify.'
        )
      );
      return;
    }
    setDoiChecking(true);
    let validCount = 0;
    let retractedCount = 0;
    let invalidCount = 0;
    try {
      for (const ref of withDoi) {
        const res = await verifyDoiStatusAndRetraction(ref.doi!);
        if (res.status === 'valid') validCount += 1;
        else if (res.status === 'retracted') retractedCount += 1;
        else invalidCount += 1;
        onUpdateCitation?.({
          ...ref,
          retractedWarning: res.retracted || ref.retractedWarning,
          doiCheckStatus: res.status,
          doiCheckMessage: res.message,
          doiCheckedAt: Date.now(),
        });
      }
      setDoiAuditSummary(
        pick(
          `Verificação Crossref (${withDoi.length} DOI): ${validCount} válido(s), ${invalidCount} não localizado(s), ${retractedCount} alerta(s) de retratação.`,
          `Crossref verification (${withDoi.length} DOIs): ${validCount} valid, ${invalidCount} not found, ${retractedCount} retraction alert(s).`
        )
      );
    } finally {
      setDoiChecking(false);
    }
  };

  const effectiveNoteKey = citations.some((c) => c.citeKey === noteKey)
    ? noteKey
    : citations[0]?.citeKey || '';

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveNoteKey || !noteQuote.trim()) return;
    onAddNote({
      id: `note-${Date.now()}`,
      citeKey: effectiveNoteKey,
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
    const normalizedLoc = normalizeCitationLocator(note.page);
    const citeLabel = ref
      ? formatInlineCitation(ref, {
          style: citationStyle,
          mode: 'parenthetical',
          locator: normalizedLoc || undefined,
          numericIndex:
            numericIndexMap.get(ref.citeKey) || numericIndexMap.size + 1,
        })
      : normalizedLoc
      ? `(@${note.citeKey}, ${normalizedLoc})`
      : `(@${note.citeKey})`;
    const html =
      note.kind === 'citacao-direta' && note.quoteText.split(/\s+/).length >= 40
        ? `<blockquote class="long-quote"><p>${note.quoteText} <span data-type="citation" data-cite-key="${note.citeKey}" data-mode="parenthetical" data-locator="${normalizedLoc}">${citeLabel}</span></p></blockquote>`
        : `<p>${note.kind === 'citacao-direta' ? `"${note.quoteText}"` : note.quoteText} <span data-type="citation" data-cite-key="${note.citeKey}" data-mode="parenthetical" data-locator="${normalizedLoc}">${citeLabel}</span>${note.comment ? ` ${note.comment}` : ''}</p>`;
    onInsertHtml(html);
  };

  const handleInsertBibliographyBlock = () => {
    if (sortedRefs.length === 0) return;
    const rows = sortedRefs
      .map((r, i) => `<p>${formatBibliographyEntryHtml(r, citationStyle, i + 1)}</p>`)
      .join('');
    onInsertHtml(`<h2>${pick('Referências', 'References')}</h2>\n${rows}`);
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
            {pick('Norma de Citação', 'Citation Style')}
          </span>
          <button
            type="button"
            onClick={onOpenCitationModal}
            className="px-2.5 py-1 rounded text-[11px] font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {pick('+ Biblioteca / DOI / BibTeX', '+ Library / DOI / BibTeX')}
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
            {pick('Ex.:', 'E.g.:')} {styleMeta.parentheticalExample} · {styleMeta.narrativeExample}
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
          {pick('Referências', 'References')} ({citations.length})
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
          {pick('Fichamento', 'Reading Notes')} ({readingNotes.length})
        </button>
      </div>

      {sub === 'bib' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={doiChecking}
              onClick={handleVerifyDois}
              className="px-2.5 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              <span>
                {doiChecking
                  ? pick('A verificar DOIs…', 'Verifying DOIs…')
                  : pick('Verificar DOIs e Retratações', 'Verify DOIs & Retractions')}
              </span>
            </button>
          </div>

          {doiAuditSummary && (
            <div
              className="p-2 rounded border text-[11px]"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              {doiAuditSummary}
            </div>
          )}

          {auditIssues.length > 0 && (
            <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 space-y-1.5">
              <div className="font-semibold flex items-center gap-1 text-[11px]">
                <AlertCircle className="w-3.5 h-3.5" /> {pick('Auditoria de Citações', 'Citation Audit')} ({auditIssues.length})
              </div>
              {auditIssues.slice(0, 4).map((iss) => (
                <div key={iss.id} className="text-[11px]">
                  • {iss.title}
                </div>
              ))}
              {duplicateCount > 0 && onDeduplicateCitations && (
                <button
                  type="button"
                  onClick={onDeduplicateCitations}
                  className="mt-1 px-2.5 py-1 rounded border border-amber-400 bg-white text-amber-950 font-semibold text-[11px] cursor-pointer hover:bg-amber-100"
                >
                  {pick(
                    `Consolidar ${duplicateCount} duplicado(s)`,
                    `Consolidate ${duplicateCount} duplicate(s)`
                  )}
                </button>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            {sortedRefs.map((ref, idx) => {
              const typeMeta = getCslItemTypeMeta(ref.type);
              const isConfirming = confirmDeleteId === ref.id;
              return (
                <div
                  key={ref.id}
                  className="p-2.5 rounded border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: ref.retractedWarning ? 'var(--danger-ink)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-code text-[10.5px] text-[var(--accent-ink)] font-semibold">
                      @{ref.citeKey}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] border"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {getLocalizedCslShortLabel(uiLocale, ref.type, typeMeta.shortLabel)}
                    </span>
                  </div>
                  <div
                    className="text-[11px] leading-snug"
                    dangerouslySetInnerHTML={{
                      __html: formatBibliographyEntryHtml(ref, citationStyle, idx + 1),
                    }}
                  />
                  {ref.doiCheckStatus && ref.doiCheckStatus !== 'unchecked' && (
                    <div className="flex items-center gap-1 text-[10.5px]">
                      {ref.doiCheckStatus === 'valid' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3 h-3" /> {ref.doiCheckMessage}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <AlertCircle className="w-3 h-3" /> {ref.doiCheckMessage}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <input
                        type="text"
                        value={quickLocators[ref.id] || ''}
                        onChange={(e) =>
                          setQuickLocators((prev) => ({ ...prev, [ref.id]: e.target.value }))
                        }
                        aria-label={pick(
                          `Página ou intervalo para @${ref.citeKey}`,
                          `Page or range for @${ref.citeKey}`
                        )}
                        placeholder={pick('p. / pp.', 'p. / pp.')}
                        title={pick(
                          'Opcional: página (ex.: 42) ou intervalo (ex.: 42–45)',
                          'Optional: page (e.g. 42) or range (e.g. 42–45)'
                        )}
                        className="w-16 px-1.5 py-0.5 rounded border text-[11px] outline-none focus:border-[var(--accent-ink)]"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-ink)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const loc = normalizeCitationLocator(quickLocators[ref.id]);
                          onInsertCitation({
                            ref,
                            mode: 'parenthetical',
                            locator: loc || undefined,
                          });
                          if (quickLocators[ref.id]) {
                            setQuickLocators((prev) => ({ ...prev, [ref.id]: '' }));
                          }
                        }}
                        className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:border-[var(--accent-ink)]"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('+ Parentética', '+ Parenthetical')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const loc = normalizeCitationLocator(quickLocators[ref.id]);
                          onInsertCitation({
                            ref,
                            mode: 'narrative',
                            locator: loc || undefined,
                          });
                          if (quickLocators[ref.id]) {
                            setQuickLocators((prev) => ({ ...prev, [ref.id]: '' }));
                          }
                        }}
                        className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:border-[var(--accent-ink)]"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('+ Narrativa', '+ Narrative')}
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      {onEditCitation && (
                        <button
                          type="button"
                          onClick={() => onEditCitation(ref)}
                          aria-label={pick(`Editar referência @${ref.citeKey}`, `Edit reference @${ref.citeKey}`)}
                          title={pick('Editar referência', 'Edit reference')}
                          className="p-1 rounded border cursor-pointer hover:border-[var(--accent-ink)]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                      {onDeleteCitation && !isConfirming && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ref.id)}
                          aria-label={pick(`Eliminar referência @${ref.citeKey}`, `Delete reference @${ref.citeKey}`)}
                          title={pick('Eliminar referência', 'Delete reference')}
                          className="p-1 rounded border cursor-pointer hover:border-[var(--danger-ink)]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--danger-ink)',
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  {isConfirming && (
                    <div className="flex items-center justify-between gap-1.5 px-2 py-1 rounded border bg-red-50 border-red-200 text-red-950 text-[10.5px]">
                      <span>{pick(`Eliminar @${ref.citeKey}?`, `Delete @${ref.citeKey}?`)}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 rounded border bg-white border-red-200 text-red-900 cursor-pointer"
                        >
                          {pick('Não', 'No')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCitation?.(ref.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-1.5 py-0.5 rounded font-semibold bg-red-700 text-white cursor-pointer"
                        >
                          {pick('Sim', 'Yes')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleInsertBibliographyBlock}
            className="w-full py-1.5 px-3 rounded border font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <FilePlus2 className="w-3.5 h-3.5" />{' '}
            {pick('Inserir Secção de Referências no Editor', 'Insert References Section in Editor')}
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
              <StickyNote className="w-3.5 h-3.5 text-[var(--accent-ink)]" />{' '}
              {pick('Nova Ficha de Leitura', 'New Reading Note')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={effectiveNoteKey}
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
                  <option value="parafrase">{pick('Paráfrase', 'Paraphrase')}</option>
                  <option value="citacao-direta">{pick('Citação Direta', 'Direct Quote')}</option>
                  <option value="comentario">{pick('Comentário', 'Commentary')}</option>
                </select>
                <input
                  type="text"
                  value={notePage}
                  onChange={(e) => setNotePage(e.target.value)}
                  aria-label={pick('Página ou intervalo da ficha', 'Reading note page or range')}
                  placeholder={noteKind === 'citacao-direta' ? 'p. 42 / 42–45' : 'p. / pp.'}
                  className="w-20 p-1.5 rounded border text-xs"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>
            <textarea
              rows={2}
              value={noteQuote}
              onChange={(e) => setNoteQuote(e.target.value)}
              placeholder={pick('Ideia ou excerto fiel da obra…', 'Key idea or verbatim excerpt from the source…')}
              className="w-full p-1.5 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />
            <input
              type="text"
              value={noteComment}
              onChange={(e) => setNoteComment(e.target.value)}
              placeholder={pick('Ligação com a sua tese (opcional)', 'Connection to your thesis (optional)')}
              className="w-full p-1.5 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />
            <button
              type="submit"
              className="w-full py-1.5 rounded font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" /> {pick('Guardar Ficha', 'Save Note')}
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
                    aria-label={pick('Eliminar ficha de leitura', 'Delete reading note')}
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
                  {pick('Inserir no Texto com Citação', 'Insert in Text with Citation')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
