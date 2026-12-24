import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Download,
  FilePlus2,
  GitFork,
  GripVertical,
  Hash,
  Link2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { getCslItemTypeMeta } from '../../data/academicCatalog';
import type {
  AssistantExperienceLevel,
  CitationStyleId,
  CitationStylePreset,
  CslReference,
  ProjectConfig,
  ReadingNoteCard,
  ReadingNoteKind,
} from '../../types/editor';
import {
  computeCitationOrderIndexMap,
  exportBibTeX,
  exportCslJson,
  exportRIS,
  extractCitedKeysFromHtml,
  findLibraryDuplicateGroups,
  formatBibliographyEntryHtml,
  getAllCitationStylePresets,
  getCitationStyleSummaryInfo,
  normalizeCitationLocator,
  sortBibliography,
  validateCitations,
  verifyDoiStatusAndRetraction,
} from '../../utils/citations';
import {
  buildZettelSynthesisHtml,
  collectZettelTags,
  filterReadingNotes,
  generateNextZettelCode,
  getConnectedNotes,
  normalizeZettelTags,
} from '../../utils/zettelkasten';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { getLocalizedCslShortLabel } from '../../utils/i18n';
import { ZettelGraphCard } from './ZettelGraphCard';
import { SourcesAntiPlagiarismCard } from './MiniGuidesHub';
import { ApudBuilderCard } from './ApudBuilderCard';

export type CitationsSubTab = 'bib' | 'fichamento';

interface CitationsNotesPanelProps {
  scopeKey?: string;
  config?: ProjectConfig;
  currentTitle?: string;
  experienceLevel?: AssistantExperienceLevel;
  docHtml: string;
  citations: CslReference[];
  citationStyle: CitationStyleId;
  allCitationStyles?: CitationStylePreset[];
  citationRulesRevision?: number;
  readingNotes: ReadingNoteCard[];
  initialSubTab?: CitationsSubTab;
  onChangeSubTab?: (sub: CitationsSubTab) => void;
  onChangeStyle: (style: CitationStyleId) => void;
  onOpenCitationModal: () => void;
  onOpenCitationRulesModal?: () => void;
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
  onUpdateNote?: (note: ReadingNoteCard) => void;
  onLinkNotes?: (sourceId: string, targetId: string) => void;
  onUnlinkNotes?: (sourceId: string, targetId: string) => void;
  onDeleteNote: (id: string) => void;
}

export const CitationsNotesPanel: React.FC<CitationsNotesPanelProps> = ({
  scopeKey = 'standalone',
  config,
  currentTitle = '',
  experienceLevel = 'avancado',
  docHtml,
  citations,
  citationStyle,
  allCitationStyles,
  citationRulesRevision = 0,
  readingNotes,
  initialSubTab,
  onChangeSubTab,
  onChangeStyle,
  onOpenCitationModal,
  onOpenCitationRulesModal,
  onInsertCitation,
  onUpdateCitation,
  onEditCitation,
  onDeleteCitation,
  onDeduplicateCitations,
  onInsertHtml,
  onAddNote,
  onUpdateNote,
  onLinkNotes,
  onUnlinkNotes,
  onDeleteNote,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [sub, setSub] = useState<CitationsSubTab>(initialSubTab || 'bib');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [doiChecking, setDoiChecking] = useState(false);
  const [doiAuditSummary, setDoiAuditSummary] = useState<string | null>(null);
  const [quickLocators, setQuickLocators] = useState<Record<string, string>>({});

  // Zettelkasten Note Form & Filter State
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteKey, setNoteKey] = useState(citations[0]?.citeKey || '');
  const [noteKind, setNoteKind] = useState<ReadingNoteKind>('parafrase');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteZettelCode, setNoteZettelCode] = useState('');
  const [notePage, setNotePage] = useState('');
  const [noteTagsInput, setNoteTagsInput] = useState('');
  const [noteQuote, setNoteQuote] = useState('');
  const [noteComment, setNoteComment] = useState('');
  const [noteInitialLinkId, setNoteInitialLinkId] = useState('');

  const [zettelQuery, setZettelQuery] = useState('');
  const [zettelKindFilter, setZettelKindFilter] = useState<ReadingNoteKind | 'all'>('all');
  const [zettelTagFilter, setZettelTagFilter] = useState<string>('');
  const [focusedNoteId, setFocusedNoteId] = useState<string | null>(null);
  const [linkPickerTargets, setLinkPickerTargets] = useState<Record<string, string>>({});
  const noteCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (initialSubTab) {
      setSub(initialSubTab);
    }
  }, [initialSubTab]);

  const availableCitationStyles = useMemo(
    () => allCitationStyles ?? getAllCitationStylePresets(),
    [allCitationStyles]
  );
  const styleMeta = useMemo(
    () => getCitationStyleSummaryInfo(citationStyle, availableCitationStyles),
    [citationStyle, availableCitationStyles, citationRulesRevision]
  );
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
    [citations, citationStyle, citedOrderKeys, citationRulesRevision]
  );

  const allTags = useMemo(() => collectZettelTags(readingNotes), [readingNotes]);
  const filteredNotes = useMemo(
    () =>
      filterReadingNotes(readingNotes, {
        query: zettelQuery,
        kind: zettelKindFilter,
        tag: zettelTagFilter,
      }),
    [readingNotes, zettelQuery, zettelKindFilter, zettelTagFilter]
  );

  const totalZettelLinks = useMemo(() => {
    const pairs = new Set<string>();
    for (const note of readingNotes) {
      for (const targetId of note.linkedNoteIds ?? []) {
        if (!readingNotes.some((other) => other.id === targetId)) continue;
        const pairKey = [note.id, targetId].sort().join('::');
        pairs.add(pairKey);
      }
    }
    return pairs.size;
  }, [readingNotes]);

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

  const resetNoteForm = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteZettelCode('');
    setNotePage('');
    setNoteTagsInput('');
    setNoteQuote('');
    setNoteComment('');
    setNoteInitialLinkId('');
  };

  const startEditNote = (note: ReadingNoteCard) => {
    setEditingNoteId(note.id);
    setNoteKey(note.citeKey);
    setNoteKind(note.kind);
    setNoteTitle(note.title || '');
    setNoteZettelCode(note.zettelCode || '');
    setNotePage(note.page || '');
    setNoteTagsInput((note.tags ?? []).join(', '));
    setNoteQuote(note.quoteText);
    setNoteComment(note.comment || '');
    setNoteInitialLinkId('');
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveNoteKey || !noteQuote.trim()) return;
    const parsedTags = normalizeZettelTags(noteTagsInput);
    const code =
      noteZettelCode.trim() ||
      (editingNoteId
        ? undefined
        : generateNextZettelCode(readingNotes, noteInitialLinkId || undefined));

    if (editingNoteId) {
      const prev = readingNotes.find((n) => n.id === editingNoteId);
      if (prev && onUpdateNote) {
        onUpdateNote({
          ...prev,
          citeKey: effectiveNoteKey,
          kind: noteKind,
          title: noteTitle.trim() || undefined,
          zettelCode: code,
          page: notePage.trim() || undefined,
          quoteText: noteQuote.trim(),
          comment: noteComment.trim(),
          tags: parsedTags,
          updatedAt: Date.now(),
        });
      }
      resetNoteForm();
      return;
    }

    const newNoteId = `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onAddNote({
      id: newNoteId,
      citeKey: effectiveNoteKey,
      kind: noteKind,
      title: noteTitle.trim() || undefined,
      zettelCode: code,
      page: notePage.trim() || undefined,
      quoteText: noteQuote.trim(),
      comment: noteComment.trim(),
      tags: parsedTags,
      linkedNoteIds: noteInitialLinkId ? [noteInitialLinkId] : [],
      createdAt: Date.now(),
    });
    resetNoteForm();
  };

  const buildNoteHtml = (
    note: ReadingNoteCard,
    includeConnectedSynthesis = false
  ): string => {
    const ref = citations.find((c) => c.citeKey === note.citeKey);
    const connected = getConnectedNotes(readingNotes, note.id);
    return buildZettelSynthesisHtml({
      note,
      connectedNotes: connected,
      citationRef: ref,
      style: citationStyle,
      numericIndex: ref
        ? numericIndexMap.get(ref.citeKey) || numericIndexMap.size + 1
        : 1,
      includeConnectedSynthesis,
    });
  };

  const handleInsertNoteIntoDoc = (
    note: ReadingNoteCard,
    includeConnectedSynthesis = false
  ) => {
    onInsertHtml(buildNoteHtml(note, includeConnectedSynthesis));
  };

  const triggerTextDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportLibrary = (format: 'bib' | 'ris' | 'json') => {
    if (sortedRefs.length === 0) return;
    if (format === 'bib') {
      triggerTextDownload(exportBibTeX(sortedRefs), 'referencias.bib', 'application/x-bibtex;charset=utf-8');
    } else if (format === 'ris') {
      triggerTextDownload(exportRIS(sortedRefs), 'referencias.ris', 'application/x-research-info-systems;charset=utf-8');
    } else {
      triggerTextDownload(exportCslJson(sortedRefs), 'referencias.json', 'application/json;charset=utf-8');
    }
  };

  const handleJumpToConnectedNote = (targetId: string) => {
    setZettelQuery('');
    setZettelKindFilter('all');
    setZettelTagFilter('');
    setFocusedNoteId(targetId);
    window.requestAnimationFrame(() => {
      const el = noteCardRefs.current[targetId];
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleInsertBibliographyBlock = () => {
    if (sortedRefs.length === 0) return;
    const rows = sortedRefs
      .map((r, i) => `<p>${formatBibliographyEntryHtml(r, citationStyle, i + 1)}</p>`)
      .join('');
    onInsertHtml(`<h2>${pick('Referências', 'References')}</h2>\n${rows}`);
  };

  const kindLabel = (kind: ReadingNoteKind): string => {
    switch (kind) {
      case 'citacao-direta':
        return pick('Citação Direta', 'Direct Quote');
      case 'parafrase':
        return pick('Paráfrase', 'Paraphrase');
      case 'comentario':
        return pick('Comentário', 'Commentary');
      case 'resumo':
        return pick('Resumo', 'Summary');
    }
  };

  return (
    <div className="space-y-3 text-sm">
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
            className="px-2.5 py-1 rounded text-[14px] font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {experienceLevel === 'iniciante'
              ? pick('+ Guardar fonte', '+ Save source')
              : pick('+ Biblioteca / DOI / BibTeX', '+ Library / DOI / BibTeX')}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label={pick('Norma de Citação', 'Citation Style')}
            value={citationStyle}
            onChange={(e) => onChangeStyle(e.target.value as CitationStyleId)}
            className="flex-1 min-w-0 p-1.5 rounded border text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <optgroup label={pick('Normas Oficiais', 'Built-in Standards')}>
              {availableCitationStyles
                .filter((s) => s.isBuiltIn)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </optgroup>
            {availableCitationStyles.some((s) => !s.isBuiltIn) && (
              <optgroup label={pick('Normas Personalizadas', 'Custom Styles')}>
                {availableCitationStyles
                  .filter((s) => !s.isBuiltIn)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
          {onOpenCitationRulesModal && (
            <button
              type="button"
              data-testid="open-citation-rules-btn"
              onClick={onOpenCitationRulesModal}
              title={pick(
                'Abrir Oficina de Regras de Citação para editar ou criar normas personalizadas',
                'Open Citation Rules Studio to customize or create citation rules'
              )}
              className="px-2.5 py-1.5 rounded border text-[14px] font-medium hover:bg-[var(--bg-surface)] cursor-pointer shrink-0 whitespace-nowrap"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--accent-ink)' }}
            >
              {pick('Regras…', 'Rules…')}
            </button>
          )}
        </div>
        <div className="text-[14px] text-[var(--text-muted)]">
          {styleMeta.keyRuleSummary}
          <div className="mt-1 font-code text-[13.5px] text-[var(--text-subtle)]">
            {pick('Ex.:', 'E.g.:')} {styleMeta.parentheticalExample} · {styleMeta.narrativeExample}
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 border-b pb-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() => {
            setSub('bib');
            onChangeSubTab?.('bib');
          }}
          aria-pressed={sub === 'bib'}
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
          onClick={() => {
            setSub('fichamento');
            onChangeSubTab?.('fichamento');
          }}
          aria-pressed={sub === 'fichamento'}
          className="px-2.5 py-1 rounded font-medium cursor-pointer inline-flex items-center gap-1"
          style={{
            backgroundColor: sub === 'fichamento' ? 'var(--accent-soft)' : 'transparent',
            color: sub === 'fichamento' ? 'var(--accent-ink)' : 'var(--text-muted)',
          }}
        >
          <GitFork className="w-3 h-3" aria-hidden="true" />
          <span>
            {experienceLevel === 'iniciante'
              ? pick('Notas de leitura', 'Reading notes')
              : pick('Fichamento & Zettelkasten', 'Notes & Zettelkasten')}{' '}
            ({readingNotes.length})
          </span>
        </button>
      </div>

      {sub === 'bib' && (
        <div className="space-y-2.5">
          <SourcesAntiPlagiarismCard
            scopeKey={scopeKey}
            config={config}
            currentTitle={currentTitle}
            defaultOpen={experienceLevel === 'iniciante' && citations.length <= 2}
          />
          <ApudBuilderCard
            styleId={citationStyle}
            library={citations}
            onInsertHtml={onInsertHtml}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={doiChecking}
              onClick={handleVerifyDois}
              className="px-2.5 py-1 rounded border text-[14px] font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              <span>
                {doiChecking
                  ? pick('A verificar DOIs…', 'Verifying DOIs…')
                  : pick('Verificar DOIs e Retratações', 'Verify DOIs & Retractions')}
              </span>
            </button>
            <div className="flex items-center gap-1" role="group" aria-label={pick('Exportar biblioteca', 'Export library')}>
              <button
                type="button"
                disabled={sortedRefs.length === 0}
                onClick={() => handleExportLibrary('bib')}
                title={pick('Exportar biblioteca em BibTeX (.bib)', 'Export library as BibTeX (.bib)')}
                aria-label={pick('Exportar .BIB', 'Export .BIB')}
                className="px-2 py-1 rounded border text-[13.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-40"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-ink)' }}
              >
                <Download className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
                <span>.BIB</span>
              </button>
              <button
                type="button"
                disabled={sortedRefs.length === 0}
                onClick={() => handleExportLibrary('ris')}
                title={pick('Exportar biblioteca em RIS (.ris)', 'Export library as RIS (.ris)')}
                aria-label={pick('Exportar .RIS', 'Export .RIS')}
                className="px-2 py-1 rounded border text-[13.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-40"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-ink)' }}
              >
                <Download className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
                <span>.RIS</span>
              </button>
              <button
                type="button"
                disabled={sortedRefs.length === 0}
                onClick={() => handleExportLibrary('json')}
                title={pick('Exportar biblioteca em CSL-JSON (.json)', 'Export library as CSL-JSON (.json)')}
                aria-label={pick('Exportar .JSON (CSL-JSON)', 'Export .JSON (CSL-JSON)')}
                className="px-2 py-1 rounded border text-[13.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-40"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-ink)' }}
              >
                <Download className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
                <span>.JSON</span>
              </button>
            </div>
          </div>

          {doiAuditSummary && (
            <div
              className="p-2 rounded border text-[14px]"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              {doiAuditSummary}
            </div>
          )}

          {auditIssues.length > 0 && (
            <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 space-y-1.5">
              <div className="font-semibold flex items-center gap-1 text-[14px]">
                <AlertCircle className="w-3.5 h-3.5" /> {pick('Auditoria de Citações', 'Citation Audit')} ({auditIssues.length})
              </div>
              {auditIssues.slice(0, 4).map((iss) => (
                <div key={iss.id} className="text-[14px]">
                  • {iss.title}
                </div>
              ))}
              {duplicateCount > 0 && onDeduplicateCitations && (
                <button
                  type="button"
                  onClick={onDeduplicateCitations}
                  className="mt-1 px-2.5 py-1 rounded border border-amber-400 bg-white text-amber-950 font-semibold text-[14px] cursor-pointer hover:bg-amber-100"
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
                    <span className="font-code text-[13.5px] text-[var(--accent-ink)] font-semibold">
                      @{ref.citeKey}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded text-[13px] border"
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
                    className="text-[14px] leading-snug"
                    dangerouslySetInnerHTML={{
                      __html: formatBibliographyEntryHtml(ref, citationStyle, idx + 1),
                    }}
                  />
                  {ref.doiCheckStatus && ref.doiCheckStatus !== 'unchecked' && (
                    <div className="flex items-center gap-1 text-[13.5px]">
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
                        className="w-16 px-1.5 py-0.5 rounded border text-[14px] outline-none focus:border-[var(--accent-ink)]"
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
                        className="px-2 py-0.5 rounded border text-[14px] cursor-pointer hover:border-[var(--accent-ink)]"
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
                        className="px-2 py-0.5 rounded border text-[14px] cursor-pointer hover:border-[var(--accent-ink)]"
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
                    <div className="flex items-center justify-between gap-1.5 px-2 py-1 rounded border bg-red-50 border-red-200 text-red-950 text-[13.5px]">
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
          {/* Create / Edit Zettelkasten Note Form */}
          <form
            onSubmit={handleSaveNote}
            className="p-2.5 rounded-lg border space-y-2"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                <span>
                  {editingNoteId
                    ? experienceLevel === 'iniciante'
                      ? pick('Editar nota de leitura', 'Edit reading note')
                      : pick('Editar Ficha Zettelkasten', 'Edit Zettelkasten Note')
                    : experienceLevel === 'iniciante'
                    ? pick('Nova nota de leitura', 'New reading note')
                    : pick('Nova Ficha / Zettelkasten', 'New Reading Note / Zettel')}
                </span>
              </div>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={resetNoteForm}
                  className="text-[13.5px] text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                >
                  {pick('Cancelar edição', 'Cancel edit')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_56px] gap-1.5">
              <select
                aria-label={pick('Obra associada à ficha', 'Associated reference')}
                value={effectiveNoteKey}
                onChange={(e) => setNoteKey(e.target.value)}
                className="min-w-0 w-full p-1.5 rounded border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                {citations.map((c) => (
                  <option key={c.id} value={c.citeKey}>
                    @{c.citeKey}
                  </option>
                ))}
              </select>
              <select
                aria-label={pick('Tipo de ficha', 'Reading note type')}
                value={noteKind}
                onChange={(e) => setNoteKind(e.target.value as ReadingNoteKind)}
                className="min-w-0 w-full p-1.5 rounded border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              >
                <option value="parafrase">{pick('Paráfrase', 'Paraphrase')}</option>
                <option value="citacao-direta">{pick('Citação Direta', 'Direct Quote')}</option>
                <option value="comentario">{pick('Comentário', 'Commentary')}</option>
                <option value="resumo">{pick('Resumo', 'Summary')}</option>
              </select>
              <input
                type="text"
                value={notePage}
                onChange={(e) => setNotePage(e.target.value)}
                aria-label={pick('Página ou intervalo da ficha', 'Reading note page or range')}
                placeholder={noteKind === 'citacao-direta' ? 'p. 42' : 'p. / pp.'}
                className="min-w-0 w-full p-1.5 rounded border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              />
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_72px] gap-1.5">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                aria-label={pick('Ideia atómica ou título da ficha', 'Atomic idea or note title')}
                placeholder={pick('Ideia atómica / título curto (opcional)', 'Atomic idea / short title (optional)')}
                className="min-w-0 w-full p-1.5 rounded border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              />
              <input
                type="text"
                value={noteZettelCode}
                onChange={(e) => setNoteZettelCode(e.target.value)}
                aria-label={experienceLevel === 'iniciante' ? pick('Código curto da nota', 'Short note code') : pick('Código Zettel', 'Zettel code')}
                placeholder={generateNextZettelCode(readingNotes, noteInitialLinkId || undefined)}
                title={
                  experienceLevel === 'iniciante'
                    ? pick('Código curto opcional para ligar notas (ex.: Z1, Z1a)', 'Optional short ID to link notes (e.g. Z1, Z1a)')
                    : pick('Código sequencial Zettelkasten (ex.: Z1, Z1a)', 'Sequential Zettelkasten ID (e.g. Z1, Z1a)')
                }
                className="min-w-0 w-full p-1.5 rounded border text-sm font-code"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              />
            </div>

            <textarea
              rows={2}
              value={noteQuote}
              onChange={(e) => setNoteQuote(e.target.value)}
              aria-label={pick('Excerto ou conteúdo da ficha', 'Note excerpt or body')}
              placeholder={pick('Ideia ou excerto fiel da obra…', 'Key idea or verbatim excerpt from the source…')}
              className="w-full p-1.5 rounded border text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />

            <input
              type="text"
              value={noteComment}
              onChange={(e) => setNoteComment(e.target.value)}
              aria-label={pick('Comentário e articulação com o texto', 'Commentary and connection to thesis')}
              placeholder={pick('Comentário / ligação com a sua tese (opcional)', 'Commentary / connection to your thesis (optional)')}
              className="w-full p-1.5 rounded border text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <input
                type="text"
                value={noteTagsInput}
                onChange={(e) => setNoteTagsInput(e.target.value)}
                aria-label={pick('Etiquetas da ficha', 'Note tags')}
                placeholder={pick('Tags: mobilidade, urbano…', 'Tags: mobility, urban…')}
                className="min-w-0 w-full p-1.5 rounded border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              />
              {!editingNoteId && readingNotes.length > 0 && (
                <select
                  aria-label={pick('Ligar inicialmente a ficha existente', 'Initially link to existing note')}
                  value={noteInitialLinkId}
                  onChange={(e) => setNoteInitialLinkId(e.target.value)}
                  className="min-w-0 w-full p-1.5 rounded border text-sm"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <option value="">{pick('Sem ligação inicial', 'No initial link')}</option>
                  {readingNotes.map((rn) => (
                    <option key={rn.id} value={rn.id}>
                      ↔ {rn.zettelCode ? `${rn.zettelCode} · ` : ''}
                      {rn.title || rn.quoteText.slice(0, 28)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-1.5 rounded font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              {editingNoteId
                ? pick('Atualizar Ficha', 'Update Note')
                : pick('Guardar Ficha', 'Save Note')}
            </button>
          </form>

          {/* Zettelkasten Graph Summary + Filter Bar */}
          {readingNotes.length > 0 && (
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between text-[14px] text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-ink)] flex items-center gap-1">
                  <GitFork className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
                  {experienceLevel === 'iniciante'
                    ? pick('Ligações entre notas', 'Note connections')
                    : pick('Rede Zettelkasten', 'Zettelkasten Network')}
                </span>
                <span className="font-code text-[13.5px]">
                  {readingNotes.length} {readingNotes.length === 1 ? pick('ficha', 'note') : pick('fichas', 'notes')} · {totalZettelLinks}{' '}
                  {totalZettelLinks === 1 ? pick('ligação ↔', 'link ↔') : pick('ligações ↔', 'links ↔')}
                </span>
              </div>

              <div className="flex gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={zettelQuery}
                    onChange={(e) => setZettelQuery(e.target.value)}
                    aria-label={pick('Filtrar fichas Zettelkasten', 'Filter Zettelkasten notes')}
                    placeholder={pick('Pesquisar por ideia, @obra, código ou tag…', 'Search by idea, @key, code, or tag…')}
                    className="w-full min-w-0 pl-6 pr-2 py-1 rounded border text-[14px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </div>
                <select
                  aria-label={pick('Filtrar por tipo de ficha', 'Filter by note type')}
                  value={zettelKindFilter}
                  onChange={(e) =>
                    setZettelKindFilter(e.target.value as ReadingNoteKind | 'all')
                  }
                  className="shrink-0 max-w-[120px] px-1.5 py-1 rounded border text-[14px]"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <option value="all">{pick('Todos os tipos', 'All types')}</option>
                  <option value="parafrase">{pick('Paráfrase', 'Paraphrase')}</option>
                  <option value="citacao-direta">{pick('Citação Direta', 'Direct Quote')}</option>
                  <option value="comentario">{pick('Comentário', 'Commentary')}</option>
                  <option value="resumo">{pick('Resumo', 'Summary')}</option>
                </select>
              </div>

              {(allTags.length > 0 || zettelQuery || zettelKindFilter !== 'all' || zettelTagFilter) && (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {allTags.map((t) => {
                    const active = zettelTagFilter.toLowerCase() === t.tag.toLowerCase();
                    return (
                      <button
                        key={t.tag}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setZettelTagFilter(active ? '' : t.tag)}
                        className="px-1.5 py-0.5 rounded border text-[13px] inline-flex items-center gap-0.5 cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                          borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                          color: active ? '#FFFFFF' : 'var(--text-muted)',
                        }}
                      >
                        <Hash className="w-2.5 h-2.5" aria-hidden="true" />
                        <span>
                          {t.tag} ({t.count})
                        </span>
                      </button>
                    );
                  })}
                  {(zettelQuery || zettelKindFilter !== 'all' || zettelTagFilter) && (
                    <button
                      type="button"
                      onClick={() => {
                        setZettelQuery('');
                        setZettelKindFilter('all');
                        setZettelTagFilter('');
                      }}
                      className="px-1.5 py-0.5 rounded text-[13px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer inline-flex items-center gap-0.5"
                    >
                      <X className="w-2.5 h-2.5" aria-hidden="true" />
                      {pick('Limpar filtros', 'Clear filters')}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Interactive SVG Zettelkasten Graph */}
          {readingNotes.length > 0 && (
            <ZettelGraphCard
              notes={readingNotes}
              matchedNoteIds={new Set(filteredNotes.map((n) => n.id))}
              hasActiveFilter={Boolean(zettelQuery || zettelKindFilter !== 'all' || zettelTagFilter)}
              onFocusNote={handleJumpToConnectedNote}
              onLinkNotes={onLinkNotes}
              onInsertSynthesis={handleInsertNoteIntoDoc}
            />
          )}

          {/* Reading Notes List */}
          <div className="space-y-2">
            {filteredNotes.length === 0 && readingNotes.length > 0 && (
              <div
                className="p-3 rounded border text-center text-[14px] text-[var(--text-muted)]"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                {pick(
                  'Nenhuma ficha corresponde ao filtro atual.',
                  'No notes match the current filter.'
                )}
              </div>
            )}

            {filteredNotes.map((n) => {
              const connected = getConnectedNotes(readingNotes, n.id);
              const connectedIdSet = new Set(connected.map((c) => c.id));
              const linkCandidates = readingNotes.filter(
                (cand) => cand.id !== n.id && !connectedIdSet.has(cand.id)
              );
              const isFocused = focusedNoteId === n.id;
              const selectedLinkTarget = linkPickerTargets[n.id] || '';

              return (
                <div
                  key={n.id}
                  ref={(el) => {
                    noteCardRefs.current[n.id] = el;
                  }}
                  draggable
                  onDragStart={(e) => {
                    const html = buildNoteHtml(n, false);
                    e.dataTransfer.setData('application/x-scriptorium-note-html', html);
                    e.dataTransfer.setData(
                      'text/plain',
                      `${n.quoteText}${n.comment ? `\n\n${n.comment}` : ''}`
                    );
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  title={pick(
                    'Arraste para o editor para inserir esta ficha com citação',
                    'Drag into the editor to insert this note with citation'
                  )}
                  data-testid={`zettel-card-${n.id}`}
                  className="p-2.5 rounded border space-y-1.5 transition-shadow cursor-grab active:cursor-grabbing"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: isFocused ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    boxShadow: isFocused ? '0 0 0 1px var(--accent-ink)' : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex flex-wrap items-center gap-1.5 text-[14px]">
                      <GripVertical className="w-3 h-3 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
                      {n.zettelCode && (
                        <span
                          className="px-1.5 py-0.5 rounded font-code font-bold text-[13px]"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-ink)',
                          }}
                        >
                          {n.zettelCode}
                        </span>
                      )}
                      <span className="font-semibold text-[var(--accent-ink)]">
                        @{n.citeKey}
                        {n.page ? ` · p. ${n.page}` : ''}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded border text-[13px] text-[var(--text-muted)]"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        {kindLabel(n.kind)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onUpdateNote && (
                        <button
                          type="button"
                          onClick={() => startEditNote(n)}
                          aria-label={pick(`Editar ficha ${n.zettelCode || n.citeKey}`, `Edit note ${n.zettelCode || n.citeKey}`)}
                          title={pick('Editar ficha', 'Edit note')}
                          className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        aria-label={pick(`Eliminar ficha ${n.zettelCode || n.citeKey}`, `Delete note ${n.zettelCode || n.citeKey}`)}
                        className="p-0.5 rounded text-[var(--danger-ink)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {n.title && (
                    <div className="text-[14.5px] font-semibold text-[var(--text-ink)]">
                      {n.title}
                    </div>
                  )}

                  <p className="text-[14px] leading-relaxed">{n.quoteText}</p>
                  {n.comment && (
                    <p className="text-[13.5px] text-[var(--text-muted)] italic">{n.comment}</p>
                  )}

                  {(n.tags ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {n.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setZettelTagFilter(tag)}
                          className="px-1.5 py-0.5 rounded text-[13px] border text-[var(--text-muted)] hover:border-[var(--accent-ink)] cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Bidirectional Zettelkasten Connections */}
                  <div
                    className="pt-1.5 border-t space-y-1.5"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {connected.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[13px] font-semibold text-[var(--text-subtle)] inline-flex items-center gap-0.5 mr-0.5">
                          <Link2 className="w-3 h-3" aria-hidden="true" />
                          {pick('Ligada a:', 'Linked to:')}
                        </span>
                        {connected.map((cn) => (
                          <span
                            key={cn.id}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[13.5px]"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--accent-ink)',
                              color: 'var(--text-ink)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => handleJumpToConnectedNote(cn.id)}
                              className="hover:underline cursor-pointer text-left"
                              title={pick(
                                `Ir para ficha ligada ${cn.zettelCode || ''} (@${cn.citeKey})`,
                                `Jump to linked note ${cn.zettelCode || ''} (@${cn.citeKey})`
                              )}
                            >
                              ↔ {cn.zettelCode ? `${cn.zettelCode} · ` : ''}
                              {cn.title || cn.quoteText.slice(0, 26)}
                            </button>
                            {onUnlinkNotes && (
                              <button
                                type="button"
                                onClick={() => onUnlinkNotes(n.id, cn.id)}
                                aria-label={pick(
                                  `Desligar ficha ${cn.zettelCode || cn.title || cn.citeKey}`,
                                  `Unlink note ${cn.zettelCode || cn.title || cn.citeKey}`
                                )}
                                title={pick('Remover ligação bidirecional', 'Remove bidirectional link')}
                                className="text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    {onLinkNotes && linkCandidates.length > 0 && (
                      <div className="flex items-center gap-1 min-w-0">
                        <select
                          aria-label={pick(
                            `Selecionar ficha para ligar a ${n.zettelCode || n.citeKey}`,
                            `Select note to link to ${n.zettelCode || n.citeKey}`
                          )}
                          value={selectedLinkTarget}
                          onChange={(e) => {
                            const targetId = e.target.value;
                            if (!targetId) return;
                            onLinkNotes(n.id, targetId);
                            setLinkPickerTargets((prev) => ({ ...prev, [n.id]: '' }));
                          }}
                          className="min-w-0 w-full flex-1 px-1.5 py-0.5 rounded border text-[13.5px]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          <option value="">
                            {pick('+ Ligar ficha bidirecionalmente…', '+ Link another note ↔…')}
                          </option>
                          {linkCandidates.map((cand) => (
                            <option key={cand.id} value={cand.id}>
                              {cand.zettelCode ? `${cand.zettelCode} · ` : ''}
                              {cand.title || cand.quoteText.slice(0, 34)} (@{cand.citeKey})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleInsertNoteIntoDoc(n, false)}
                      className="px-2 py-0.5 rounded border text-[14px] cursor-pointer hover:border-[var(--accent-ink)]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {pick('Inserir no Texto com Citação', 'Insert in Text with Citation')}
                    </button>
                    {connected.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleInsertNoteIntoDoc(n, true)}
                        className="px-2 py-0.5 rounded border text-[14px] font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent-ink)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        {pick('Inserir Síntese + Ligações', 'Insert Synthesis + Links')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
