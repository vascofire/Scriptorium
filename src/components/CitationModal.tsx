import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Check,
  CloudDownload,
  Download,
  FileUp,
  Globe,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CITATION_STYLES_META,
  CSL_ITEM_TYPES_META,
  getCslItemTypeMeta,
} from '../data/academicCatalog';
import type { CitationStyleId, CslAuthor, CslItemType, CslReference } from '../types/editor';
import {
  detectAndParseBibContent,
  ensureUniqueCiteKey,
  exportBibTeX,
  fetchBibUrlFeed,
  fetchCrossrefByDoi,
  fetchOpenAlexWork,
  fetchOpenLibraryByIsbn,
  fetchOrcidWorks,
  fetchPubMedByPmid,
  fetchZoteroLibrary,
  formatBibliographyEntryText,
  formatInlineCitation,
  makeCiteKey,
} from '../utils/citations';

interface CitationModalProps {
  open: boolean;
  citations: CslReference[];
  activeStyle: CitationStyleId;
  initialEditRefId?: string | null;
  onClearInitialEditRef?: () => void;
  onClose: () => void;
  onInsertCitation: (params: {
    ref: CslReference;
    mode: 'parenthetical' | 'narrative';
    locator?: string;
  }) => void;
  onAddReferences: (refs: CslReference[]) => void;
  onUpdateReference?: (ref: CslReference) => void;
  onDeleteReference?: (id: string) => void;
  onChangeStyle: (style: CitationStyleId) => void;
}

const GROUP_LABELS: Record<
  'periodicos' | 'livros' | 'academicas' | 'digitais-midia' | 'normas-tecnicas',
  string
> = {
  periodicos: 'Periódicos e Imprensa',
  livros: 'Livros e Obras de Referência',
  academicas: 'Trabalhos Académicos e Relatórios',
  'digitais-midia': 'Web, Entrevistas e Audiovisual',
  'normas-tecnicas': 'Legislação, Patentes e Software',
};

function formatAuthorsForInput(authors: CslAuthor[]): string {
  return authors
    .map((a) => {
      if (a.literal) return a.literal;
      return a.given ? `${a.family}, ${a.given}` : a.family;
    })
    .join('; ');
}

function parseAuthorsFromInput(raw: string): CslAuthor[] {
  return raw
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((name) => {
      if (name.includes(',')) {
        const [fam, giv] = name.split(',').map((p) => p.trim());
        return { family: fam, given: giv || '' };
      }
      const parts = name.split(/\s+/);
      if (parts.length === 1) return { family: parts[0], given: '' };
      return {
        family: parts[parts.length - 1] || name,
        given: parts.slice(0, -1).join(' '),
      };
    });
}

export const CitationModal: React.FC<CitationModalProps> = ({
  open,
  citations,
  activeStyle,
  initialEditRefId,
  onClearInitialEditRef,
  onClose,
  onInsertCitation,
  onAddReferences,
  onUpdateReference,
  onDeleteReference,
  onChangeStyle,
}) => {
  const [tab, setTab] = useState<'inserir' | 'adicionar' | 'importar'>('inserir');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<CslItemType | 'all'>('all');
  const [citeMode, setCiteMode] = useState<'parenthetical' | 'narrative'>('parenthetical');
  const [locator, setLocator] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Manual add / edit form state
  const [editingRefId, setEditingRefId] = useState<string | null>(null);
  const [mType, setMType] = useState<CslItemType>('article-journal');
  const [mCiteKey, setMCiteKey] = useState('');
  const [mTitle, setMTitle] = useState('');
  const [mAuthors, setMAuthors] = useState('');
  const [mYear, setMYear] = useState(String(new Date().getFullYear()));
  const [mContainer, setMContainer] = useState('');
  const [mEditors, setMEditors] = useState('');
  const [mPublisher, setMPublisher] = useState('');
  const [mPlace, setMPlace] = useState('');
  const [mEdition, setMEdition] = useState('');
  const [mSection, setMSection] = useState('');
  const [mVolume, setMVolume] = useState('');
  const [mIssue, setMIssue] = useState('');
  const [mPages, setMPages] = useState('');
  const [mDoi, setMDoi] = useState('');
  const [mIsbn, setMIsbn] = useState('');
  const [mUrl, setMUrl] = useState('');
  const [mAccessedDate, setMAccessedDate] = useState('');

  // DOI / PMID / OpenAlex / ISBN / BibTeX / RIS / Cloud connectors
  const [lookupSource, setLookupSource] = useState<'auto' | 'doi' | 'pmid' | 'openalex' | 'isbn'>('auto');
  const [lookupInput, setLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [cloudProvider, setCloudProvider] = useState<'zotero' | 'orcid' | 'url'>('zotero');
  const [cloudQuery, setCloudQuery] = useState('');
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudPreviewRefs, setCloudPreviewRefs] = useState<CslReference[]>([]);
  const [cloudSelectedIds, setCloudSelectedIds] = useState<Record<string, boolean>>({});
  const [cloudPreviewSource, setCloudPreviewSource] = useState<string | null>(null);
  const bibFileInputRef = useRef<HTMLInputElement | null>(null);
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const resetFormFields = () => {
    setEditingRefId(null);
    setMType('article-journal');
    setMCiteKey('');
    setMTitle('');
    setMAuthors('');
    setMYear(String(new Date().getFullYear()));
    setMContainer('');
    setMEditors('');
    setMPublisher('');
    setMPlace('');
    setMEdition('');
    setMSection('');
    setMVolume('');
    setMIssue('');
    setMPages('');
    setMDoi('');
    setMIsbn('');
    setMUrl('');
    setMAccessedDate('');
  };

  const populateFormForEdit = (ref: CslReference) => {
    setEditingRefId(ref.id);
    setMType(ref.type || 'book');
    setMCiteKey(ref.citeKey || '');
    setMTitle(ref.title || '');
    setMAuthors(formatAuthorsForInput(ref.authors || []));
    setMYear(ref.issuedYear || '');
    setMContainer(ref.containerTitle || '');
    setMEditors(ref.editors || '');
    setMPublisher(ref.publisher || '');
    setMPlace(ref.publisherPlace || '');
    setMEdition(ref.edition || '');
    setMSection(ref.section || '');
    setMVolume(ref.volume || '');
    setMIssue(ref.issue || '');
    setMPages(ref.pages || '');
    setMDoi(ref.doi || '');
    setMIsbn(ref.isbn || '');
    setMUrl(ref.url || '');
    setMAccessedDate(ref.accessedDate || '');
    setStatusMsg(null);
    setConfirmDeleteId(null);
    setTab('adicionar');
  };

  useEffect(() => {
    if (!open || !initialEditRefId) return;
    const found = citations.find((c) => c.id === initialEditRefId);
    if (found) {
      populateFormForEdit(found);
    }
    onClearInitialEditRef?.();
  }, [open, initialEditRefId, citations, onClearInitialEditRef]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return citations.filter((c) => {
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.citeKey.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.containerTitle || '').toLowerCase().includes(q) ||
        c.authors.some((a) => `${a.family} ${a.given} ${a.literal || ''}`.toLowerCase().includes(q))
      );
    });
  }, [citations, query, typeFilter]);

  const typeMeta = useMemo(() => getCslItemTypeMeta(mType), [mType]);

  const groupedTypes = useMemo(() => {
    const groups = new Map<CslItemTypeMetaGroup, typeof CSL_ITEM_TYPES_META>();
    for (const item of CSL_ITEM_TYPES_META) {
      const list = groups.get(item.group) || [];
      list.push(item);
      groups.set(item.group, list);
    }
    return Array.from(groups.entries());
  }, []);

  if (!open) return null;

  const handleCloseModal = () => {
    setConfirmDeleteId(null);
    resetFormFields();
    setTab('inserir');
    onClose();
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    const authors = parseAuthorsFromInput(mAuthors);
    const existingTarget = editingRefId
      ? citations.find((c) => c.id === editingRefId)
      : undefined;

    const rawKey = mCiteKey.trim() || makeCiteKey(authors, mYear, mTitle);
    const finalCiteKey = ensureUniqueCiteKey(rawKey, citations, editingRefId || undefined);

    const nextDoi = mDoi.trim() || undefined;
    const doiChanged = existingTarget && existingTarget.doi !== nextDoi;

    const builtRef: CslReference = {
      ...(existingTarget || {
        id: `ref-${Date.now()}`,
        addedAt: Date.now(),
      }),
      citeKey: finalCiteKey,
      type: mType,
      title: mTitle.trim(),
      authors,
      issuedYear: mYear.trim() || 's.d.',
      containerTitle: mContainer.trim() || undefined,
      editors: mEditors.trim() || undefined,
      publisher: mPublisher.trim() || undefined,
      publisherPlace: mPlace.trim() || undefined,
      edition: mEdition.trim() || undefined,
      section: mSection.trim() || undefined,
      volume: mVolume.trim() || undefined,
      issue: mIssue.trim() || undefined,
      pages: mPages.trim() || undefined,
      doi: nextDoi,
      isbn: mIsbn.trim() || undefined,
      url: mUrl.trim() || undefined,
      accessedDate: mAccessedDate.trim() || undefined,
      doiCheckStatus: doiChanged ? 'unchecked' : existingTarget?.doiCheckStatus,
      doiCheckMessage: doiChanged ? undefined : existingTarget?.doiCheckMessage,
    };

    if (editingRefId && onUpdateReference) {
      onUpdateReference(builtRef);
      setStatusMsg(`Referência "@${builtRef.citeKey}" atualizada.`);
    } else {
      onAddReferences([builtRef]);
      setStatusMsg(`Referência "@${builtRef.citeKey}" adicionada à biblioteca.`);
    }
    resetFormFields();
    setTab('inserir');
  };

  const handleDoiOrIsbnLookup = async () => {
    if (!lookupInput.trim()) return;
    setLookupLoading(true);
    setStatusMsg(null);
    const clean = lookupInput.trim();
    const digitsOnly = clean.replace(/[-\s]/g, '');

    let resolvedSource = lookupSource;
    if (resolvedSource === 'auto') {
      if (/^(pmid[:\s]*\d+|https?:\/\/pubmed\.ncbi)/i.test(clean) || /^\d{6,9}$/.test(clean)) {
        resolvedSource = 'pmid';
      } else if (/^W\d+$/i.test(clean) || /openalex\.org/i.test(clean)) {
        resolvedSource = 'openalex';
      } else if (/^(97[89])?\d{9}[\dXx]$/.test(digitsOnly)) {
        resolvedSource = 'isbn';
      } else {
        resolvedSource = 'doi';
      }
    }

    let ref: CslReference | null = null;
    let sourceLabel = 'Crossref';
    if (resolvedSource === 'pmid') {
      ref = await fetchPubMedByPmid(clean);
      sourceLabel = 'PubMed';
    } else if (resolvedSource === 'openalex') {
      ref = await fetchOpenAlexWork(clean);
      sourceLabel = 'OpenAlex';
    } else if (resolvedSource === 'isbn') {
      ref = await fetchOpenLibraryByIsbn(clean);
      sourceLabel = 'OpenLibrary';
    } else {
      ref = await fetchCrossrefByDoi(clean);
      sourceLabel = 'Crossref';
    }

    setLookupLoading(false);
    if (ref) {
      const uniqueRef: CslReference = {
        ...ref,
        citeKey: ensureUniqueCiteKey(ref.citeKey, citations),
      };
      onAddReferences([uniqueRef]);
      setLookupInput('');
      setStatusMsg(`Importada via ${sourceLabel}: @${uniqueRef.citeKey}`);
      setTab('inserir');
    } else {
      setStatusMsg(`Não foi possível obter metadados online via ${sourceLabel} para "${clean}".`);
    }
  };

  const populatePreviewRefs = (refs: CslReference[], sourceName: string) => {
    setCloudPreviewRefs(refs);
    const sel: Record<string, boolean> = {};
    refs.forEach((r) => {
      sel[r.id] = true;
    });
    setCloudSelectedIds(sel);
    setCloudPreviewSource(sourceName);
  };

  const handleCloudConnectFetch = async () => {
    const q = cloudQuery.trim();
    if (!q) return;
    setCloudLoading(true);
    setStatusMsg(null);
    if (cloudProvider === 'zotero') {
      const res = await fetchZoteroLibrary(q);
      setCloudLoading(false);
      if (res.error) {
        setStatusMsg(res.error);
        return;
      }
      if (res.refs.length === 0) {
        setStatusMsg('A biblioteca ou coleção Zotero não devolveu registos bibliográficos.');
        return;
      }
      populatePreviewRefs(res.refs, 'Zotero');
    } else if (cloudProvider === 'orcid') {
      const res = await fetchOrcidWorks(q);
      setCloudLoading(false);
      if (res.error) {
        setStatusMsg(res.error);
        return;
      }
      if (res.refs.length === 0) {
        setStatusMsg('Nenhuma publicação pública encontrada neste perfil ORCID.');
        return;
      }
      populatePreviewRefs(res.refs, `ORCID (${res.orcid})`);
    } else {
      const res = await fetchBibUrlFeed(q);
      setCloudLoading(false);
      if (res.error) {
        setStatusMsg(res.error);
        return;
      }
      populatePreviewRefs(res.refs, `Feed ${(res.format || 'HTTPS').toUpperCase()}`);
    }
  };

  const handleImportSelectedPreview = () => {
    const chosen = cloudPreviewRefs.filter((r) => cloudSelectedIds[r.id]);
    if (chosen.length === 0) return;
    const running = [...citations];
    const deduped = chosen.map((item) => {
      const key = ensureUniqueCiteKey(item.citeKey, running);
      const withKey = { ...item, citeKey: key };
      running.push(withKey);
      return withKey;
    });
    onAddReferences(deduped);
    setCloudPreviewRefs([]);
    setCloudSelectedIds({});
    setCloudPreviewSource(null);
    setStatusMsg(`${deduped.length} referência(s) importada(s) para a biblioteca!`);
    setTab('inserir');
  };

  const handlePreviewBulk = () => {
    const raw = importText.trim();
    if (!raw) return;
    const detected = detectAndParseBibContent(raw);
    if (detected.refs.length > 0) {
      populatePreviewRefs(detected.refs, detected.format.toUpperCase());
    } else {
      setStatusMsg('Formato CSL-JSON, BibTeX ou RIS não reconhecido.');
    }
  };

  const handleImportBulk = () => {
    const raw = importText.trim();
    if (!raw) return;
    const detected = detectAndParseBibContent(raw);
    if (detected.refs.length > 0) {
      const running = [...citations];
      const deduped = detected.refs.map((item) => {
        const key = ensureUniqueCiteKey(item.citeKey, running);
        const withKey = { ...item, citeKey: key };
        running.push(withKey);
        return withKey;
      });
      onAddReferences(deduped);
      setImportText('');
      setStatusMsg(`${deduped.length} referência(s) importada(s)!`);
      setTab('inserir');
    } else {
      setStatusMsg('Formato CSL-JSON, BibTeX ou RIS não reconhecido.');
    }
  };

  const handleBibFileUpload = async (file: File) => {
    try {
      const txt = await file.text();
      const detected = detectAndParseBibContent(txt);
      if (detected.refs.length === 0) {
        setStatusMsg(`Nenhum registo bibliográfico reconhecido em "${file.name}".`);
        return;
      }
      populatePreviewRefs(detected.refs, `${file.name} (${detected.format.toUpperCase()})`);
      setStatusMsg(`${detected.refs.length} registo(s) carregado(s) para pré-visualização.`);
    } catch {
      setStatusMsg(`Não foi possível ler o ficheiro "${file.name}".`);
    }
  };

  const handleDownloadBib = () => {
    const bib = exportBibTeX(citations);
    const blob = new Blob([bib], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'referencias.bib';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = (ref: CslReference) => {
    onDeleteReference?.(ref.id);
    if (editingRefId === ref.id) {
      resetFormFields();
    }
    setConfirmDeleteId(null);
    setStatusMsg(`Referência "@${ref.citeKey}" eliminada da biblioteca.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Gestor de Citações e Referências"
    >
      <div
        className="w-full max-w-3xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-[var(--accent-ink)]" />
            <h2 className="font-editorial-display text-base font-semibold">
              Citações & Biblioteca Bibliográfica
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Fechar citações"
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-2 border-b text-xs"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['inserir', `Biblioteca (${citations.length})`],
                ['adicionar', editingRefId ? 'Editar Referência' : 'Nova Referência'],
                ['importar', 'DOI · PMID · OpenAlex · BibTeX'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id !== 'adicionar' && editingRefId) {
                    resetFormFields();
                  }
                  setTab(id);
                }}
                className="px-3 py-1.5 rounded font-medium cursor-pointer"
                style={{
                  backgroundColor: tab === id ? 'var(--accent-ink)' : 'transparent',
                  color: tab === id ? '#FFFFFF' : 'var(--text-muted)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] text-[var(--text-subtle)]">Norma:</label>
            <select
              aria-label="Norma de citação"
              value={activeStyle}
              onChange={(e) => onChangeStyle(e.target.value as CitationStyleId)}
              className="p-1 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              {CITATION_STYLES_META.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 text-xs flex-1">
          {statusMsg && (
            <div className="px-3 py-2 rounded border bg-emerald-50 border-emerald-200 text-emerald-900 flex items-center justify-between gap-2">
              <span>{statusMsg}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                aria-label="Fechar aviso"
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {tab === 'inserir' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-4 relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--text-subtle)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filtrar autor, título ou chave…"
                    className="w-full pl-8 pr-2.5 py-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    aria-label="Filtrar por tipo de obra"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as CslItemType | 'all')}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="all">Todos os tipos</option>
                    {CSL_ITEM_TYPES_META.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <select
                    aria-label="Modo de citação no texto"
                    value={citeMode}
                    onChange={(e) => setCiteMode(e.target.value as 'parenthetical' | 'narrative')}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="parenthetical">Parentética (Autor, Ano)</option>
                    <option value="narrative">Narrativa Autor (Ano)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={locator}
                    onChange={(e) => setLocator(e.target.value)}
                    placeholder="Pág. (p. 45)"
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              </div>

              {filtered.length === 0 ? (
                <div
                  className="p-6 text-center rounded-lg border text-[var(--text-muted)]"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  Nenhuma referência encontrada para os filtros atuais.
                </div>
              ) : (
                <div className="space-y-2">
                  {filtered.map((ref, idx) => {
                    const itemMeta = getCslItemTypeMeta(ref.type);
                    const isConfirming = confirmDeleteId === ref.id;
                    return (
                      <div
                        key={ref.id}
                        className="p-3 rounded-lg border flex flex-col gap-2"
                        style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[var(--accent-ink)]">
                                {formatInlineCitation(ref, {
                                  style: activeStyle,
                                  mode: citeMode,
                                  locator,
                                  numericIndex: idx + 1,
                                })}
                              </span>
                              <span className="font-code text-[11px] text-[var(--text-subtle)]">
                                @{ref.citeKey}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-medium border"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                {itemMeta.shortLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">
                              {formatBibliographyEntryText(ref, activeStyle, idx + 1)}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onInsertCitation({
                                  ref,
                                  mode: citeMode,
                                  locator: locator.trim() || undefined,
                                });
                                handleCloseModal();
                              }}
                              className="px-2.5 py-1.5 rounded font-semibold text-white cursor-pointer"
                              style={{ backgroundColor: 'var(--accent-ink)' }}
                            >
                              Inserir Citação
                            </button>
                            {onUpdateReference && (
                              <button
                                type="button"
                                onClick={() => populateFormForEdit(ref)}
                                aria-label={`Editar referência @${ref.citeKey}`}
                                title="Editar referência"
                                className="px-2 py-1.5 rounded border inline-flex items-center gap-1 font-medium cursor-pointer hover:border-[var(--accent-ink)]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-ink)',
                                }}
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Editar</span>
                              </button>
                            )}
                            {onDeleteReference && !isConfirming && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(ref.id)}
                                aria-label={`Eliminar referência @${ref.citeKey}`}
                                title="Eliminar referência"
                                className="px-2 py-1.5 rounded border inline-flex items-center gap-1 font-medium cursor-pointer hover:border-[var(--danger-ink)]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--danger-ink)',
                                }}
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Eliminar</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isConfirming && (
                          <div
                            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded border bg-red-50 border-red-200 text-red-950 text-[11px]"
                          >
                            <span>Eliminar permanentemente «{ref.title}» (@{ref.citeKey})?</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded border bg-white border-red-200 text-red-900 cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(ref)}
                                className="px-2 py-0.5 rounded font-semibold bg-red-700 text-white cursor-pointer"
                              >
                                Confirmar Eliminação
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'adicionar' && (
            <form onSubmit={handleSaveManual} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {editingRefId && (
                <div
                  className="sm:col-span-2 px-3 py-2 rounded-lg border flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-ink)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <span className="font-medium">
                    A editar referência <strong>@{mCiteKey || 'ref'}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetFormFields();
                      setTab('inserir');
                    }}
                    className="text-[11px] underline cursor-pointer"
                  >
                    Cancelar edição
                  </button>
                </div>
              )}

              <div>
                <label className="block font-medium mb-1">Tipo de Obra</label>
                <select
                  aria-label="Tipo de Obra"
                  value={mType}
                  onChange={(e) => setMType(e.target.value as CslItemType)}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                >
                  {groupedTypes.map(([group, items]) => (
                    <optgroup key={group} label={GROUP_LABELS[group]}>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium mb-1">Ano de Publicação</label>
                  <input
                    type="text"
                    aria-label="Ano de Publicação"
                    value={mYear}
                    onChange={(e) => setMYear(e.target.value)}
                    placeholder="2026 ou s.d."
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Chave (@citeKey)</label>
                  <input
                    type="text"
                    aria-label="Chave de citação"
                    value={mCiteKey}
                    onChange={(e) => setMCiteKey(e.target.value)}
                    placeholder="Auto (ex: silva2026)"
                    className="w-full p-2 rounded border font-code"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">{typeMeta.authorLabel}</label>
                <input
                  type="text"
                  aria-label="Autores"
                  value={mAuthors}
                  onChange={(e) => setMAuthors(e.target.value)}
                  placeholder={typeMeta.authorPlaceholder}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Título Completo</label>
                <input
                  type="text"
                  aria-label="Título Completo"
                  required
                  value={mTitle}
                  onChange={(e) => setMTitle(e.target.value)}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              {typeMeta.containerLabel && (
                <div className={typeMeta.editorsLabel || typeMeta.publisherLabel ? '' : 'sm:col-span-2'}>
                  <label className="block font-medium mb-1">{typeMeta.containerLabel}</label>
                  <input
                    type="text"
                    aria-label={typeMeta.containerLabel}
                    value={mContainer}
                    onChange={(e) => setMContainer(e.target.value)}
                    placeholder={typeMeta.containerPlaceholder}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              )}

              {typeMeta.editorsLabel && (
                <div>
                  <label className="block font-medium mb-1">{typeMeta.editorsLabel}</label>
                  <input
                    type="text"
                    aria-label={typeMeta.editorsLabel}
                    value={mEditors}
                    onChange={(e) => setMEditors(e.target.value)}
                    placeholder={typeMeta.editorsPlaceholder}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              )}

              {typeMeta.publisherLabel && (
                <div>
                  <label className="block font-medium mb-1">{typeMeta.publisherLabel}</label>
                  <input
                    type="text"
                    aria-label={typeMeta.publisherLabel}
                    value={mPublisher}
                    onChange={(e) => setMPublisher(e.target.value)}
                    placeholder={typeMeta.publisherPlaceholder}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              )}

              <div>
                <label className="block font-medium mb-1">Local / Cidade</label>
                <input
                  type="text"
                  aria-label="Local ou Cidade"
                  value={mPlace}
                  onChange={(e) => setMPlace(e.target.value)}
                  placeholder="Ex: Lisboa, São Paulo"
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              {typeMeta.editionLabel && (
                <div>
                  <label className="block font-medium mb-1">{typeMeta.editionLabel}</label>
                  <input
                    type="text"
                    aria-label={typeMeta.editionLabel}
                    value={mEdition}
                    onChange={(e) => setMEdition(e.target.value)}
                    placeholder={typeMeta.editionPlaceholder}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              )}

              {typeMeta.sectionLabel && (
                <div>
                  <label className="block font-medium mb-1">{typeMeta.sectionLabel}</label>
                  <input
                    type="text"
                    aria-label={typeMeta.sectionLabel}
                    value={mSection}
                    onChange={(e) => setMSection(e.target.value)}
                    placeholder={typeMeta.sectionPlaceholder}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              )}

              {(typeMeta.volumeLabel || typeMeta.issueLabel) && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium mb-1">{typeMeta.volumeLabel || 'Volume'}</label>
                    <input
                      type="text"
                      aria-label={typeMeta.volumeLabel || 'Volume'}
                      value={mVolume}
                      onChange={(e) => setMVolume(e.target.value)}
                      placeholder="Ex: 12"
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{typeMeta.issueLabel || 'Número'}</label>
                    <input
                      type="text"
                      aria-label={typeMeta.issueLabel || 'Número'}
                      value={mIssue}
                      onChange={(e) => setMIssue(e.target.value)}
                      placeholder="Ex: 3"
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-medium mb-1">Páginas (ex: 45–62)</label>
                <input
                  type="text"
                  aria-label="Páginas"
                  value={mPages}
                  onChange={(e) => setMPages(e.target.value)}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              {typeMeta.showDoi !== false && (
                <div>
                  <label className="block font-medium mb-1">DOI (opcional)</label>
                  <input
                    type="text"
                    aria-label="DOI"
                    value={mDoi}
                    onChange={(e) => setMDoi(e.target.value)}
                    placeholder="10.1000/..."
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              )}

              {typeMeta.showIsbn && (
                <div>
                  <label className="block font-medium mb-1">ISBN (opcional)</label>
                  <input
                    type="text"
                    aria-label="ISBN"
                    value={mIsbn}
                    onChange={(e) => setMIsbn(e.target.value)}
                    placeholder="978-..."
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              )}

              <div>
                <label className="block font-medium mb-1">URL / Endereço Web (opcional)</label>
                <input
                  type="text"
                  aria-label="URL"
                  value={mUrl}
                  onChange={(e) => setMUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Data de Acesso (opcional)</label>
                <input
                  type="text"
                  aria-label="Data de Acesso"
                  value={mAccessedDate}
                  onChange={(e) => setMAccessedDate(e.target.value)}
                  placeholder="Ex: 12 dez. 2026"
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                {editingRefId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetFormFields();
                      setTab('inserir');
                    }}
                    className="px-3.5 py-2 rounded border font-medium cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded text-white font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-ink)' }}
                >
                  {editingRefId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {editingRefId ? 'Guardar Alterações' : 'Guardar na Biblioteca'}
                </button>
              </div>
            </form>
          )}

          {tab === 'importar' && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg border space-y-2" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                    Busca por DOI, PubMed (PMID), OpenAlex ou ISBN
                  </div>
                  <select
                    aria-label="Base de busca bibliográfica"
                    value={lookupSource}
                    onChange={(e) => setLookupSource(e.target.value as typeof lookupSource)}
                    className="px-2 py-1 rounded border text-[11px]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="auto">Detetar automaticamente</option>
                    <option value="doi">DOI (Crossref)</option>
                    <option value="pmid">PMID (PubMed)</option>
                    <option value="openalex">OpenAlex (ID ou DOI)</option>
                    <option value="isbn">ISBN (OpenLibrary)</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    placeholder="Ex: 10.1037/amp0000123 · PMID 34400810 · W2741809807 · 9780143126560"
                    className="flex-1 p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                  <button
                    type="button"
                    disabled={lookupLoading}
                    onClick={handleDoiOrIsbnLookup}
                    className="px-3.5 py-2 rounded font-semibold text-white cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: 'var(--accent-ink)' }}
                  >
                    {lookupLoading ? 'A obter…' : 'Obter Metadados'}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-lg border space-y-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CloudDownload className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                    Conectores de Leitura na Nuvem (Zotero · ORCID · Feed HTTPS)
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['zotero', 'Zotero'],
                        ['orcid', 'ORCID'],
                        ['url', 'Feed HTTPS'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCloudProvider(id)}
                        className="px-2 py-1 rounded text-[11px] font-medium border cursor-pointer"
                        style={{
                          backgroundColor: cloudProvider === id ? 'var(--accent-ink)' : 'var(--bg-surface)',
                          borderColor: cloudProvider === id ? 'var(--accent-ink)' : 'var(--border-hairline)',
                          color: cloudProvider === id ? '#FFFFFF' : 'var(--text-muted)',
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    aria-label="Identificador ou URL do conector na nuvem"
                    value={cloudQuery}
                    onChange={(e) => setCloudQuery(e.target.value)}
                    placeholder={
                      cloudProvider === 'zotero'
                        ? 'Ex: users/475425 · groups/2140196 · URL de coleção Zotero'
                        : cloudProvider === 'orcid'
                        ? 'Ex: 0000-0002-1825-0097 ou https://orcid.org/...'
                        : 'Ex: https://exemplo.org/referencias.json (.json / .bib / .ris)'
                    }
                    className="flex-1 p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  />
                  <button
                    type="button"
                    disabled={cloudLoading}
                    onClick={handleCloudConnectFetch}
                    className="px-3.5 py-2 rounded font-semibold text-white cursor-pointer disabled:opacity-50 shrink-0"
                    style={{ backgroundColor: 'var(--accent-ink)' }}
                  >
                    {cloudLoading ? 'A sincronizar…' : 'Carregar Registos'}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Sincronização apenas de leitura: pré-visualize e selecione abaixo os registos a importar para a biblioteca do documento.
                </p>
              </div>

              {cloudPreviewRefs.length > 0 && (
                <div
                  className="p-3 rounded-lg border space-y-2"
                  style={{ borderColor: 'var(--accent-ink)', backgroundColor: 'var(--accent-soft)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-[var(--text-ink)]">
                      Pré-visualização ({cloudPreviewSource}) · {cloudPreviewRefs.filter((r) => cloudSelectedIds[r.id]).length}/{cloudPreviewRefs.length} selecionado(s)
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const all: Record<string, boolean> = {};
                          cloudPreviewRefs.forEach((r) => {
                            all[r.id] = true;
                          });
                          setCloudSelectedIds(all);
                        }}
                        className="px-2 py-1 rounded border text-[11px] bg-white/80 dark:bg-black/20 cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        Selecionar tudo
                      </button>
                      <button
                        type="button"
                        onClick={() => setCloudSelectedIds({})}
                        className="px-2 py-1 rounded border text-[11px] bg-white/80 dark:bg-black/20 cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        Limpar seleção
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCloudPreviewRefs([]);
                          setCloudSelectedIds({});
                          setCloudPreviewSource(null);
                        }}
                        className="px-2 py-1 rounded border text-[11px] bg-white/80 dark:bg-black/20 cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {cloudPreviewRefs.map((ref) => {
                      const checked = Boolean(cloudSelectedIds[ref.id]);
                      return (
                        <label
                          key={ref.id}
                          className="flex items-start gap-2 p-2 rounded border cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: checked ? 'var(--accent-ink)' : 'var(--border-hairline)',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCloudSelectedIds((prev) => ({
                                ...prev,
                                [ref.id]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 accent-[var(--accent-ink)]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-[var(--text-ink)] truncate">
                              {ref.title}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              @{ref.citeKey} · {ref.issuedYear}
                              {ref.containerTitle ? ` · ${ref.containerTitle}` : ''}
                              {ref.doi ? ` · DOI ${ref.doi}` : ''}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!cloudPreviewRefs.some((r) => cloudSelectedIds[r.id])}
                      onClick={handleImportSelectedPreview}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded font-semibold text-white cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent-ink)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Importar selecionadas ({cloudPreviewRefs.filter((r) => cloudSelectedIds[r.id]).length})
                    </button>
                  </div>
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="font-semibold">Colar ou carregar CSL-JSON (.json), BibTeX (.bib) ou RIS (.ris)</label>
                  <div className="flex items-center gap-3">
                    <input
                      ref={bibFileInputRef}
                      type="file"
                      accept=".bib,.ris,.json,.csl"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleBibFileUpload(file);
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => bibFileInputRef.current?.click()}
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      <FileUp className="w-3 h-3" /> Carregar Ficheiro (.bib / .ris / .json)
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBib}
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> Exportar Biblioteca (.bib)
                    </button>
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="@article{silva2024, author={Silva, Maria}, title={...}, journal={...}, year={2024}}"
                  className="w-full p-2.5 rounded border font-code text-[11.5px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={handlePreviewBulk}
                    className="px-3 py-1.5 rounded border font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    Pré-visualizar
                  </button>
                  <button
                    type="button"
                    onClick={handleImportBulk}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-ink)' }}
                  >
                    <Upload className="w-3.5 h-3.5" /> Importar Tudo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

type CslItemTypeMetaGroup =
  | 'periodicos'
  | 'livros'
  | 'academicas'
  | 'digitais-midia'
  | 'normas-tecnicas';
