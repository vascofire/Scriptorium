import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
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
  CSL_ITEM_TYPES_META,
  getCslItemTypeMeta,
} from '../data/academicCatalog';
import type {
  CitationStyleId,
  CitationStylePreset,
  CslAuthor,
  CslItemType,
  CslReference,
} from '../types/editor';
import {
  deduplicateIncomingReferences,
  detectAndParseBibContent,
  ensureUniqueCiteKey,
  exportBibTeX,
  exportCslJson,
  exportRIS,
  fetchBibUrlFeed,
  fetchCrossrefByDoi,
  fetchOpenAlexWork,
  fetchOpenLibraryByIsbn,
  fetchOrcidWorks,
  fetchPubMedByPmid,
  fetchZoteroLibrary,
  findDuplicateReference,
  findLibraryDuplicateGroups,
  formatBibliographyEntryText,
  formatInlineCitation,
  getAllCitationStylePresets,
  makeCiteKey,
  mergeReferenceMetadata,
  normalizeCitationLocator,
} from '../utils/citations';
import { useUiLocale } from '../contexts/UiLocaleContext';

interface CitationModalProps {
  open: boolean;
  citations: CslReference[];
  activeStyle: CitationStyleId;
  allCitationStyles?: CitationStylePreset[];
  initialEditRefId?: string | null;
  initialQuery?: string;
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
  onDeduplicateReferences?: () => void;
  onChangeStyle: (style: CitationStyleId) => void;
  onOpenCitationRulesModal?: () => void;
}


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
  allCitationStyles,
  initialEditRefId,
  initialQuery,
  onClearInitialEditRef,
  onClose,
  onInsertCitation,
  onAddReferences,
  onUpdateReference,
  onDeleteReference,
  onDeduplicateReferences,
  onChangeStyle,
  onOpenCitationRulesModal,
}) => {
  const { pick } = useUiLocale();
  const groupLabels: Record<
    'periodicos' | 'livros' | 'academicas' | 'digitais-midia' | 'normas-tecnicas',
    string
  > = {
    periodicos: pick('Periódicos e Imprensa', 'Journals & Press'),
    livros: pick('Livros e Obras de Referência', 'Books & Reference Works'),
    academicas: pick('Trabalhos Académicos e Relatórios', 'Academic Works & Reports'),
    'digitais-midia': pick('Web, Entrevistas e Audiovisual', 'Web, Interviews & Media'),
    'normas-tecnicas': pick('Legislação, Patentes e Software', 'Legislation, Patents & Software'),
  };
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

  useEffect(() => {
    if (!open || initialEditRefId) return;
    if (initialQuery !== undefined) {
      setQuery(initialQuery);
      setTab('inserir');
    }
  }, [open, initialQuery, initialEditRefId]);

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

  const libraryDuplicateGroups = useMemo(
    () => findLibraryDuplicateGroups(citations),
    [citations]
  );
  const totalLibraryDuplicates = useMemo(
    () => libraryDuplicateGroups.reduce((acc, g) => acc + g.duplicates.length, 0),
    [libraryDuplicateGroups]
  );

  const manualDuplicateMatch = useMemo(() => {
    if (editingRefId) return null;
    if (!mTitle.trim() && !mDoi.trim() && !mIsbn.trim()) return null;
    return findDuplicateReference(
      {
        title: mTitle.trim(),
        authors: parseAuthorsFromInput(mAuthors),
        issuedYear: mYear.trim(),
        doi: mDoi.trim() || undefined,
        isbn: mIsbn.trim() || undefined,
      },
      citations
    );
  }, [editingRefId, mTitle, mAuthors, mYear, mDoi, mIsbn, citations]);

  const previewDuplicatesMap = useMemo(() => {
    const map = new Map<
      string,
      { existing: CslReference; reason: 'doi' | 'isbn' | 'title-author-year' | 'title-only' }
    >();
    const seenInBatch: CslReference[] = [...citations];
    for (const item of cloudPreviewRefs) {
      const hit = findDuplicateReference(item, seenInBatch);
      if (hit) {
        map.set(item.id, hit);
      } else {
        seenInBatch.push(item);
      }
    }
    return map;
  }, [cloudPreviewRefs, citations]);

  if (!open) return null;

  const handleCloseModal = () => {
    setConfirmDeleteId(null);
    setQuery('');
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
      setStatusMsg(pick(`Referência "@${builtRef.citeKey}" atualizada.`, `Reference "@${builtRef.citeKey}" updated.`));
    } else if (manualDuplicateMatch) {
      const { merged, changed } = mergeReferenceMetadata(manualDuplicateMatch.existing, builtRef);
      if (changed && onUpdateReference) {
        onUpdateReference(merged);
      } else {
        onAddReferences([builtRef]);
      }
      setStatusMsg(
        pick(
          `Duplicado evitado: metadados consolidados em "@${manualDuplicateMatch.existing.citeKey}" (${manualDuplicateMatch.reason === 'doi' ? 'mesmo DOI' : manualDuplicateMatch.reason === 'isbn' ? 'mesmo ISBN' : 'título equivalente'}).`,
          `Duplicate avoided: metadata consolidated into "@${manualDuplicateMatch.existing.citeKey}".`
        )
      );
    } else {
      onAddReferences([builtRef]);
      setStatusMsg(pick(`Referência "@${builtRef.citeKey}" adicionada à biblioteca.`, `Reference "@${builtRef.citeKey}" added to library.`));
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
      const dedupRes = deduplicateIncomingReferences([ref], citations);
      setLookupInput('');
      if (dedupRes.added.length > 0) {
        onAddReferences(dedupRes.added);
        setStatusMsg(
          pick(
            `Importada via ${sourceLabel}: @${dedupRes.added[0].citeKey}`,
            `Imported via ${sourceLabel}: @${dedupRes.added[0].citeKey}`
          )
        );
      } else if (dedupRes.skippedDuplicates.length > 0) {
        const hit = dedupRes.skippedDuplicates[0];
        if (dedupRes.updatedExisting.length > 0) {
          onAddReferences([ref]);
        }
        setStatusMsg(
          pick(
            `Já presente na biblioteca como @${hit.existing.citeKey} — duplicado evitado${dedupRes.updatedExisting.length > 0 ? ' e metadados completados' : ''}.`,
            `Already in library as @${hit.existing.citeKey} — duplicate skipped${dedupRes.updatedExisting.length > 0 ? ' and metadata enriched' : ''}.`
          )
        );
      }
      setTab('inserir');
    } else {
      setStatusMsg(pick(
        `Não foi possível obter metadados online via ${sourceLabel} para "${clean}".`,
        `Could not fetch online metadata via ${sourceLabel} for "${clean}".`
      ));
    }
  };

  const populatePreviewRefs = (refs: CslReference[], sourceName: string) => {
    setCloudPreviewRefs(refs);
    const sel: Record<string, boolean> = {};
    const seenBatch: CslReference[] = [...citations];
    refs.forEach((r) => {
      const hit = findDuplicateReference(r, seenBatch);
      if (hit) {
        sel[r.id] = false;
      } else {
        sel[r.id] = true;
        seenBatch.push(r);
      }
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
        setStatusMsg(pick('A biblioteca ou coleção Zotero não devolveu registos bibliográficos.', 'The Zotero library or collection returned no bibliography records.'));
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
        setStatusMsg(pick('Nenhuma publicação pública encontrada neste perfil ORCID.', 'No public publications found on this ORCID profile.'));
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
    const dedupRes = deduplicateIncomingReferences(chosen, citations);
    onAddReferences(chosen);
    setCloudPreviewRefs([]);
    setCloudSelectedIds({});
    setCloudPreviewSource(null);
    const skippedCount = dedupRes.skippedDuplicates.length;
    setStatusMsg(
      skippedCount > 0
        ? pick(
            `${dedupRes.added.length} referência(s) importada(s); ${skippedCount} duplicado(s) consolidado(s) automaticamente.`,
            `${dedupRes.added.length} reference(s) imported; ${skippedCount} duplicate(s) automatically consolidated.`
          )
        : pick(
            `${dedupRes.added.length} referência(s) importada(s) para a biblioteca!`,
            `${dedupRes.added.length} reference(s) imported into library!`
          )
    );
    setTab('inserir');
  };

  const handlePreviewBulk = () => {
    const raw = importText.trim();
    if (!raw) return;
    const detected = detectAndParseBibContent(raw);
    if (detected.refs.length > 0) {
      populatePreviewRefs(detected.refs, detected.format.toUpperCase());
    } else {
      setStatusMsg(pick('Formato CSL-JSON, BibTeX ou RIS não reconhecido.', 'Unrecognized CSL-JSON, BibTeX, or RIS format.'));
    }
  };

  const handleImportBulk = () => {
    const raw = importText.trim();
    if (!raw) return;
    const detected = detectAndParseBibContent(raw);
    if (detected.refs.length > 0) {
      const dedupRes = deduplicateIncomingReferences(detected.refs, citations);
      onAddReferences(detected.refs);
      setImportText('');
      const skippedCount = dedupRes.skippedDuplicates.length;
      setStatusMsg(
        skippedCount > 0
          ? pick(
              `${dedupRes.added.length} referência(s) importada(s); ${skippedCount} duplicado(s) ignorado(s)/consolidado(s).`,
              `${dedupRes.added.length} reference(s) imported; ${skippedCount} duplicate(s) skipped/consolidated.`
            )
          : pick(
              `${dedupRes.added.length} referência(s) importada(s)!`,
              `${dedupRes.added.length} reference(s) imported!`
            )
      );
      setTab('inserir');
    } else {
      setStatusMsg(pick('Formato CSL-JSON, BibTeX ou RIS não reconhecido.', 'Unrecognized CSL-JSON, BibTeX, or RIS format.'));
    }
  };

  const handleBibFileUpload = async (file: File) => {
    try {
      const txt = await file.text();
      const detected = detectAndParseBibContent(txt);
      if (detected.refs.length === 0) {
        setStatusMsg(pick(`Nenhum registo bibliográfico reconhecido em "${file.name}".`, `No bibliography records recognized in "${file.name}".`));
        return;
      }
      populatePreviewRefs(detected.refs, `${file.name} (${detected.format.toUpperCase()})`);
      setStatusMsg(pick(`${detected.refs.length} registo(s) carregado(s) para pré-visualização.`, `${detected.refs.length} record(s) loaded for preview.`));
    } catch {
      setStatusMsg(pick(`Não foi possível ler o ficheiro "${file.name}".`, `Could not read file "${file.name}".`));
    }
  };

  const triggerBibDownload = (content: string, filename: string, mime: string) => {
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

  const handleDownloadBib = () => {
    triggerBibDownload(exportBibTeX(citations), 'referencias.bib', 'application/x-bibtex;charset=utf-8');
  };

  const handleDownloadRis = () => {
    triggerBibDownload(exportRIS(citations), 'referencias.ris', 'application/x-research-info-systems;charset=utf-8');
  };

  const handleDownloadCslJson = () => {
    triggerBibDownload(exportCslJson(citations), 'referencias.json', 'application/json;charset=utf-8');
  };

  const handleConfirmDelete = (ref: CslReference) => {
    onDeleteReference?.(ref.id);
    if (editingRefId === ref.id) {
      resetFormFields();
    }
    setConfirmDeleteId(null);
    setStatusMsg(pick(`Referência "@${ref.citeKey}" eliminada da biblioteca.`, `Reference "@${ref.citeKey}" deleted from library.`));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick('Gestor de Citações e Referências', 'Citations & Reference Manager')}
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
              {pick('Citações & Biblioteca Bibliográfica', 'Citations & Bibliography Library')}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label={pick('Fechar citações', 'Close citations')}
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-2 border-b text-sm"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['inserir', `${pick('Biblioteca', 'Library')} (${citations.length})`],
                ['adicionar', editingRefId ? pick('Editar Referência', 'Edit Reference') : pick('Nova Referência', 'New Reference')],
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
            <label className="text-[14px] text-[var(--text-subtle)]">{pick('Norma:', 'Style:')}</label>
            <select
              aria-label={pick('Norma de citação', 'Citation style')}
              value={activeStyle}
              onChange={(e) => onChangeStyle(e.target.value as CitationStyleId)}
              className="p-1 rounded border text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              {(allCitationStyles ?? getAllCitationStylePresets()).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
            {onOpenCitationRulesModal && (
              <button
                type="button"
                onClick={onOpenCitationRulesModal}
                className="px-2 py-1 rounded border text-[14px] font-medium hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--accent-ink)' }}
              >
                {pick('Regras…', 'Rules…')}
              </button>
            )}
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 text-sm flex-1">
          {statusMsg && (
            <div className="px-3 py-2 rounded border bg-emerald-50 border-emerald-200 text-emerald-900 flex items-center justify-between gap-2">
              <span>{statusMsg}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                aria-label={pick('Fechar aviso', 'Dismiss notice')}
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
                    placeholder={pick('Filtrar autor, título ou chave…', 'Filter author, title, or key…')}
                    className="w-full pl-8 pr-2.5 py-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    aria-label={pick('Filtrar por tipo de obra', 'Filter by work type')}
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as CslItemType | 'all')}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="all">{pick('Todos os tipos', 'All types')}</option>
                    {CSL_ITEM_TYPES_META.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <select
                    aria-label={pick('Modo de citação no texto', 'In-text citation mode')}
                    value={citeMode}
                    onChange={(e) => setCiteMode(e.target.value as 'parenthetical' | 'narrative')}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="parenthetical">{pick('Parentética (Autor, Ano)', 'Parenthetical (Author, Year)')}</option>
                    <option value="narrative">{pick('Narrativa Autor (Ano)', 'Narrative Author (Year)')}</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={locator}
                    onChange={(e) => setLocator(e.target.value)}
                    aria-label={pick('Página ou localizador', 'Page or locator')}
                    placeholder={pick('Pág(s) (42, 42–45)', 'Page(s) (42, 42–45)')}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              </div>

              {totalLibraryDuplicates > 0 && onDeduplicateReferences && (
                <div className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[14.5px]">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {pick(
                        `Foram detetadas ${totalLibraryDuplicates} referência(s) duplicada(s) na biblioteca (mesmo DOI, ISBN ou título).`,
                        `Detected ${totalLibraryDuplicates} duplicate reference(s) in library (matching DOI, ISBN, or title).`
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onDeduplicateReferences();
                      setStatusMsg(
                        pick(
                          `${totalLibraryDuplicates} referência(s) duplicada(s) consolidada(s) na biblioteca.`,
                          `${totalLibraryDuplicates} duplicate reference(s) consolidated in library.`
                        )
                      );
                    }}
                    className="px-2.5 py-1 rounded border border-amber-400 bg-white text-amber-950 font-semibold text-[14px] cursor-pointer hover:bg-amber-100"
                  >
                    {pick(
                      `Consolidar duplicados (${totalLibraryDuplicates})`,
                      `Consolidate duplicates (${totalLibraryDuplicates})`
                    )}
                  </button>
                </div>
              )}

              {filtered.length === 0 ? (
                <div
                  className="p-6 text-center rounded-lg border text-[var(--text-muted)]"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  {pick('Nenhuma referência encontrada para os filtros atuais.', 'No references found matching the current filters.')}
                </div>
              ) : (
                <div className="space-y-2">
                  {filtered.map((ref, idx) => {
                    const itemMeta = getCslItemTypeMeta(ref.type);
                    const isConfirming = confirmDeleteId === ref.id;
                    const normalizedLoc = normalizeCitationLocator(locator);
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
                                  locator: normalizedLoc || undefined,
                                  numericIndex: idx + 1,
                                })}
                              </span>
                              <span className="font-code text-[14px] text-[var(--text-subtle)]">
                                @{ref.citeKey}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded text-[13px] font-medium border"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                {itemMeta.shortLabel}
                              </span>
                            </div>
                            <div className="text-[14px] text-[var(--text-muted)] mt-1 leading-relaxed">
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
                                  locator: normalizedLoc || undefined,
                                });
                                handleCloseModal();
                              }}
                              className="px-2.5 py-1.5 rounded font-semibold text-white cursor-pointer"
                              style={{ backgroundColor: 'var(--accent-ink)' }}
                            >
                              {pick('Inserir Citação', 'Insert Citation')}
                            </button>
                            {onUpdateReference && (
                              <button
                                type="button"
                                onClick={() => populateFormForEdit(ref)}
                                aria-label={pick(`Editar referência @${ref.citeKey}`, `Edit reference @${ref.citeKey}`)}
                                title={pick('Editar referência', 'Edit reference')}
                                className="px-2 py-1.5 rounded border inline-flex items-center gap-1 font-medium cursor-pointer hover:border-[var(--accent-ink)]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-ink)',
                                }}
                              >
                                <Pencil className="w-3 h-3" />
                                <span>{pick('Editar', 'Edit')}</span>
                              </button>
                            )}
                            {onDeleteReference && !isConfirming && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(ref.id)}
                                aria-label={pick(`Eliminar referência @${ref.citeKey}`, `Delete reference @${ref.citeKey}`)}
                                title={pick('Eliminar referência', 'Delete reference')}
                                className="px-2 py-1.5 rounded border inline-flex items-center gap-1 font-medium cursor-pointer hover:border-[var(--danger-ink)]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--danger-ink)',
                                }}
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>{pick('Eliminar', 'Delete')}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isConfirming && (
                          <div
                            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded border bg-red-50 border-red-200 text-red-950 text-[14px]"
                          >
                            <span>{pick(`Eliminar permanentemente «${ref.title}» (@${ref.citeKey})?`, `Permanently delete “${ref.title}” (@${ref.citeKey})?`)}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded border bg-white border-red-200 text-red-900 cursor-pointer"
                              >
                                {pick('Cancelar', 'Cancel')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(ref)}
                                className="px-2 py-0.5 rounded font-semibold bg-red-700 text-white cursor-pointer"
                              >
                                {pick('Confirmar Eliminação', 'Confirm Deletion')}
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
                    {pick('A editar referência', 'Editing reference')} <strong>@{mCiteKey || 'ref'}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      resetFormFields();
                      setTab('inserir');
                    }}
                    className="text-[14px] underline cursor-pointer"
                  >
                    {pick('Cancelar edição', 'Cancel editing')}
                  </button>
                </div>
              )}

              {!editingRefId && manualDuplicateMatch && (
                <div className="sm:col-span-2 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[14.5px]">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {pick(
                        `Possível duplicado de @${manualDuplicateMatch.existing.citeKey} (${manualDuplicateMatch.reason === 'doi' ? 'mesmo DOI' : manualDuplicateMatch.reason === 'isbn' ? 'mesmo ISBN' : 'mesmo título'}). Ao guardar, os metadados serão consolidados sem duplicar.`,
                        `Possible duplicate of @${manualDuplicateMatch.existing.citeKey} (${manualDuplicateMatch.reason}). Saving will consolidate metadata without duplicating.`
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => populateFormForEdit(manualDuplicateMatch.existing)}
                    className="px-2 py-1 rounded border border-amber-400 bg-white text-amber-950 font-semibold text-[14px] cursor-pointer hover:bg-amber-100"
                  >
                    {pick(
                      `Editar @${manualDuplicateMatch.existing.citeKey}`,
                      `Edit @${manualDuplicateMatch.existing.citeKey}`
                    )}
                  </button>
                </div>
              )}

              <div>
                <label className="block font-medium mb-1">{pick('Tipo de Obra', 'Work Type')}</label>
                <select
                  aria-label={pick('Tipo de Obra', 'Work Type')}
                  value={mType}
                  onChange={(e) => setMType(e.target.value as CslItemType)}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                >
                  {groupedTypes.map(([group, items]) => (
                    <optgroup key={group} label={groupLabels[group]}>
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
                  <label className="block font-medium mb-1">{pick('Ano de Publicação', 'Publication Year')}</label>
                  <input
                    type="text"
                    aria-label={pick('Ano de Publicação', 'Publication Year')}
                    value={mYear}
                    onChange={(e) => setMYear(e.target.value)}
                    placeholder={pick('2026 ou s.d.', '2026 or n.d.')}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{pick('Chave (@citeKey)', 'Key (@citeKey)')}</label>
                  <input
                    type="text"
                    aria-label={pick('Chave de citação', 'Citation key')}
                    value={mCiteKey}
                    onChange={(e) => setMCiteKey(e.target.value)}
                    placeholder={pick('Auto (ex: silva2026)', 'Auto (e.g. silva2026)')}
                    className="w-full p-2 rounded border font-code"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">{typeMeta.authorLabel}</label>
                <input
                  type="text"
                  aria-label={pick('Autores', 'Authors')}
                  value={mAuthors}
                  onChange={(e) => setMAuthors(e.target.value)}
                  placeholder={typeMeta.authorPlaceholder}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">{pick('Título Completo', 'Full Title')}</label>
                <input
                  type="text"
                  aria-label={pick('Título Completo', 'Full Title')}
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
                <label className="block font-medium mb-1">{pick('Local / Cidade', 'Place / City')}</label>
                <input
                  type="text"
                  aria-label={pick('Local ou Cidade', 'Place or City')}
                  value={mPlace}
                  onChange={(e) => setMPlace(e.target.value)}
                  placeholder={pick('Ex: Lisboa, São Paulo', 'E.g. London, New York')}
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
                      placeholder={pick('Ex: 12', 'E.g. 12')}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{typeMeta.issueLabel || pick('Número', 'Issue')}</label>
                    <input
                      type="text"
                      aria-label={typeMeta.issueLabel || pick('Número', 'Issue')}
                      value={mIssue}
                      onChange={(e) => setMIssue(e.target.value)}
                      placeholder={pick('Ex: 3', 'E.g. 3')}
                      className="w-full p-2 rounded border"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-medium mb-1">{pick('Páginas (ex: 45–62)', 'Pages (e.g. 45–62)')}</label>
                <input
                  type="text"
                  aria-label={pick('Páginas', 'Pages')}
                  value={mPages}
                  onChange={(e) => setMPages(e.target.value)}
                  className="w-full p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>

              {typeMeta.showDoi !== false && (
                <div>
                  <label className="block font-medium mb-1">{pick('DOI (opcional)', 'DOI (optional)')}</label>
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
                  <label className="block font-medium mb-1">{pick('ISBN (opcional)', 'ISBN (optional)')}</label>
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
                <label className="block font-medium mb-1">{pick('URL / Endereço Web (opcional)', 'URL / Web Address (optional)')}</label>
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
                <label className="block font-medium mb-1">{pick('Data de Acesso (opcional)', 'Accessed Date (optional)')}</label>
                <input
                  type="text"
                  aria-label={pick('Data de Acesso', 'Accessed Date')}
                  value={mAccessedDate}
                  onChange={(e) => setMAccessedDate(e.target.value)}
                  placeholder={pick('Ex: 12 dez. 2026', 'E.g. Dec 12, 2026')}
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
                    {pick('Cancelar', 'Cancel')}
                  </button>
                )}
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded text-white font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-ink)' }}
                >
                  {editingRefId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {editingRefId ? pick('Guardar Alterações', 'Save Changes') : pick('Guardar na Biblioteca', 'Save to Library')}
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
                    {pick('Busca por DOI, PubMed (PMID), OpenAlex ou ISBN', 'Lookup by DOI, PubMed (PMID), OpenAlex, or ISBN')}
                  </div>
                  <select
                    aria-label={pick('Base de busca bibliográfica', 'Bibliography lookup source')}
                    value={lookupSource}
                    onChange={(e) => setLookupSource(e.target.value as typeof lookupSource)}
                    className="px-2 py-1 rounded border text-[14px]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="auto">{pick('Detetar automaticamente', 'Auto-detect')}</option>
                    <option value="doi">DOI (Crossref)</option>
                    <option value="pmid">PMID (PubMed)</option>
                    <option value="openalex">{pick('OpenAlex (ID ou DOI)', 'OpenAlex (ID or DOI)')}</option>
                    <option value="isbn">ISBN (OpenLibrary)</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    placeholder={pick('Ex: 10.1037/amp0000123 · PMID 34400810 · W2741809807 · 9780143126560', 'E.g. 10.1037/amp0000123 · PMID 34400810 · W2741809807 · 9780143126560')}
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
                    {lookupLoading ? pick('A obter…', 'Fetching…') : pick('Obter Metadados', 'Fetch Metadata')}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-lg border space-y-2.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CloudDownload className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                    {pick('Conectores de Leitura na Nuvem (Zotero · ORCID · Feed HTTPS)', 'Cloud Read Connectors (Zotero · ORCID · HTTPS Feed)')}
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['zotero', 'Zotero'],
                        ['orcid', 'ORCID'],
                        ['url', pick('Feed HTTPS', 'HTTPS Feed')],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCloudProvider(id)}
                        className="px-2 py-1 rounded text-[14px] font-medium border cursor-pointer"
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
                    aria-label={pick('Identificador ou URL do conector na nuvem', 'Cloud connector identifier or URL')}
                    value={cloudQuery}
                    onChange={(e) => setCloudQuery(e.target.value)}
                    placeholder={
                      cloudProvider === 'zotero'
                        ? pick('Ex: users/475425 · groups/2140196 · URL de coleção Zotero', 'E.g. users/475425 · groups/2140196 · Zotero collection URL')
                        : cloudProvider === 'orcid'
                        ? pick('Ex: 0000-0002-1825-0097 ou https://orcid.org/...', 'E.g. 0000-0002-1825-0097 or https://orcid.org/...')
                        : pick('Ex: https://exemplo.org/referencias.json (.json / .bib / .ris)', 'E.g. https://example.org/references.json (.json / .bib / .ris)')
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
                    {cloudLoading ? pick('A sincronizar…', 'Syncing…') : pick('Carregar Registos', 'Load Records')}
                  </button>
                </div>
                <p className="text-[14px] text-[var(--text-subtle)]">
                  {pick(
                    'Sincronização apenas de leitura: pré-visualize e selecione abaixo os registos a importar para a biblioteca do documento.',
                    'Read-only sync: preview and select records below to import into the document library.'
                  )}
                </p>
              </div>

              {cloudPreviewRefs.length > 0 && (
                <div
                  className="p-3 rounded-lg border space-y-2"
                  style={{ borderColor: 'var(--accent-ink)', backgroundColor: 'var(--accent-soft)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-[var(--text-ink)]">
                      {pick('Pré-visualização', 'Preview')} ({cloudPreviewSource}) · {cloudPreviewRefs.filter((r) => cloudSelectedIds[r.id]).length}/{cloudPreviewRefs.length} {pick('selecionado(s)', 'selected')}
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
                        className="px-2 py-1 rounded border text-[14px] bg-white/80 dark:bg-black/20 cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('Selecionar tudo', 'Select all')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCloudSelectedIds({})}
                        className="px-2 py-1 rounded border text-[14px] bg-white/80 dark:bg-black/20 cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('Limpar seleção', 'Clear selection')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCloudPreviewRefs([]);
                          setCloudSelectedIds({});
                          setCloudPreviewSource(null);
                        }}
                        className="px-2 py-1 rounded border text-[14px] bg-white/80 dark:bg-black/20 cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('Fechar', 'Close')}
                      </button>
                    </div>
                  </div>
                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {cloudPreviewRefs.map((ref) => {
                      const checked = Boolean(cloudSelectedIds[ref.id]);
                      const dupHit = previewDuplicatesMap.get(ref.id);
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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-[var(--text-ink)] truncate">
                                {ref.title}
                              </span>
                              {dupHit && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[13px] font-semibold shrink-0">
                                  {pick(
                                    `Duplicado de @${dupHit.existing.citeKey} (${dupHit.reason === 'doi' ? 'DOI' : dupHit.reason === 'isbn' ? 'ISBN' : 'Título'})`,
                                    `Duplicate of @${dupHit.existing.citeKey}`
                                  )}
                                </span>
                              )}
                            </div>
                            <div className="text-[14px] text-[var(--text-muted)]">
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
                      {pick('Importar selecionadas', 'Import selected')} ({cloudPreviewRefs.filter((r) => cloudSelectedIds[r.id]).length})
                    </button>
                  </div>
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="font-semibold">{pick('Colar ou carregar CSL-JSON (.json), BibTeX (.bib) ou RIS (.ris)', 'Paste or upload CSL-JSON (.json), BibTeX (.bib), or RIS (.ris)')}</label>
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
                      className="flex items-center gap-1 text-[14px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      <FileUp className="w-3 h-3" /> {pick('Carregar Ficheiro (.bib / .ris / .json)', 'Upload File (.bib / .ris / .json)')}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBib}
                      className="flex items-center gap-1 text-[14px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> {pick('.bib', '.bib')}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadRis}
                      className="flex items-center gap-1 text-[14px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> {pick('.ris', '.ris')}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCslJson}
                      className="flex items-center gap-1 text-[14px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> {pick('CSL-JSON', 'CSL-JSON')}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="@article{silva2024, author={Silva, Maria}, title={...}, journal={...}, year={2024}}"
                  className="w-full p-2.5 rounded border font-code text-[14.5px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={handlePreviewBulk}
                    className="px-3 py-1.5 rounded border font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    {pick('Pré-visualizar', 'Preview')}
                  </button>
                  <button
                    type="button"
                    onClick={handleImportBulk}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-ink)' }}
                  >
                    <Upload className="w-3.5 h-3.5" /> {pick('Importar Tudo', 'Import All')}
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
