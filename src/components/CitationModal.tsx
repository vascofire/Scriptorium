import React, { useMemo, useState } from 'react';
import { BookMarked, Download, Globe, Plus, Search, Upload, X } from 'lucide-react';
import { CITATION_STYLES_META } from '../data/academicCatalog';
import type { CitationStyleId, CslItemType, CslReference } from '../types/editor';
import {
  exportBibTeX,
  fetchCrossrefByDoi,
  fetchOpenLibraryByIsbn,
  formatBibliographyEntryText,
  formatInlineCitation,
  makeCiteKey,
  parseBibTeX,
  parseRIS,
} from '../utils/citations';

interface CitationModalProps {
  open: boolean;
  citations: CslReference[];
  activeStyle: CitationStyleId;
  onClose: () => void;
  onInsertCitation: (params: {
    ref: CslReference;
    mode: 'parenthetical' | 'narrative';
    locator?: string;
  }) => void;
  onAddReferences: (refs: CslReference[]) => void;
  onChangeStyle: (style: CitationStyleId) => void;
}

export const CitationModal: React.FC<CitationModalProps> = ({
  open,
  citations,
  activeStyle,
  onClose,
  onInsertCitation,
  onAddReferences,
  onChangeStyle,
}) => {
  const [tab, setTab] = useState<'inserir' | 'adicionar' | 'importar'>('inserir');
  const [query, setQuery] = useState('');
  const [citeMode, setCiteMode] = useState<'parenthetical' | 'narrative'>('parenthetical');
  const [locator, setLocator] = useState('');

  // Manual form
  const [mType, setMType] = useState<CslItemType>('article-journal');
  const [mTitle, setMTitle] = useState('');
  const [mAuthors, setMAuthors] = useState('');
  const [mYear, setMYear] = useState(String(new Date().getFullYear()));
  const [mJournalOrPub, setMJournalOrPub] = useState('');
  const [mPlace, setMPlace] = useState('');
  const [mPages, setMPages] = useState('');
  const [mDoi, setMDoi] = useState('');

  // DOI / ISBN / BibTeX / RIS import
  const [lookupInput, setLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return citations;
    return citations.filter(
      (c) =>
        c.citeKey.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.authors.some((a) => `${a.family} ${a.given}`.toLowerCase().includes(q))
    );
  }, [citations, query]);

  if (!open) return null;

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    const authors = mAuthors
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => {
        if (name.includes(',')) {
          const [fam, giv] = name.split(',').map((p) => p.trim());
          return { family: fam, given: giv || '' };
        }
        const parts = name.split(/\s+/);
        return {
          family: parts[parts.length - 1] || name,
          given: parts.slice(0, -1).join(' '),
        };
      });

    const newRef: CslReference = {
      id: `ref-${Date.now()}`,
      citeKey: makeCiteKey(authors, mYear, mTitle),
      type: mType,
      title: mTitle.trim(),
      authors,
      issuedYear: mYear.trim() || 's.d.',
      containerTitle: mType === 'article-journal' ? mJournalOrPub.trim() || undefined : undefined,
      publisher: mType !== 'article-journal' ? mJournalOrPub.trim() || undefined : undefined,
      publisherPlace: mPlace.trim() || undefined,
      pages: mPages.trim() || undefined,
      doi: mDoi.trim() || undefined,
      addedAt: Date.now(),
    };
    onAddReferences([newRef]);
    setMTitle('');
    setMAuthors('');
    setStatusMsg(`Referência "@${newRef.citeKey}" adicionada.`);
    setTab('inserir');
  };

  const handleDoiOrIsbnLookup = async () => {
    if (!lookupInput.trim()) return;
    setLookupLoading(true);
    setStatusMsg(null);
    const clean = lookupInput.trim();
    const isIsbn = /^(97[89])?\d{9}[\dXx]$/.test(clean.replace(/[-\s]/g, ''));
    const ref = isIsbn ? await fetchOpenLibraryByIsbn(clean) : await fetchCrossrefByDoi(clean);
    setLookupLoading(false);
    if (ref) {
      onAddReferences([ref]);
      setLookupInput('');
      setStatusMsg(`Importada via ${isIsbn ? 'OpenLibrary' : 'Crossref'}: @${ref.citeKey}`);
      setTab('inserir');
    } else {
      setStatusMsg('Não foi possível obter metadados online para este DOI/ISBN.');
    }
  };

  const handleImportBulk = () => {
    const raw = importText.trim();
    if (!raw) return;
    const parsed = raw.includes('TY  -') ? parseRIS(raw) : parseBibTeX(raw);
    if (parsed.length > 0) {
      onAddReferences(parsed);
      setImportText('');
      setStatusMsg(`${parsed.length} referência(s) importada(s)!`);
      setTab('inserir');
    } else {
      setStatusMsg('Formato BibTeX ou RIS não reconhecido.');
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
            onClick={onClose}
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
          <div className="flex gap-1">
            {(
              [
                ['inserir', `Inserir no Texto (${citations.length})`],
                ['adicionar', 'Nova Referência'],
                ['importar', 'DOI · ISBN · BibTeX · RIS'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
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
            <div className="px-3 py-2 rounded border bg-emerald-50 border-emerald-200 text-emerald-900">
              {statusMsg}
            </div>
          )}

          {tab === 'inserir' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-6 relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--text-subtle)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filtrar por autor, título ou chave…"
                    className="w-full pl-8 pr-2.5 py-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={citeMode}
                    onChange={(e) => setCiteMode(e.target.value as 'parenthetical' | 'narrative')}
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  >
                    <option value="parenthetical">Parentética (Autor, Ano)</option>
                    <option value="narrative">Narrativa Autor (Ano)</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={locator}
                    onChange={(e) => setLocator(e.target.value)}
                    placeholder="Pág. (ex: p. 45)"
                    className="w-full p-2 rounded border"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                {filtered.map((ref, idx) => (
                  <div
                    key={ref.id}
                    className="p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--accent-ink)]">
                        {formatInlineCitation(ref, {
                          style: activeStyle,
                          mode: citeMode,
                          locator,
                          numericIndex: idx + 1,
                        })}{' '}
                        <span className="font-code text-[11px] text-[var(--text-subtle)]">
                          @{ref.citeKey}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {formatBibliographyEntryText(ref, activeStyle, idx + 1)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onInsertCitation({ ref, mode: citeMode, locator: locator.trim() || undefined });
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded font-semibold text-white shrink-0 cursor-pointer"
                      style={{ backgroundColor: 'var(--accent-ink)' }}
                    >
                      Inserir Citação
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'adicionar' && (
            <form onSubmit={handleManualAdd} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Tipo de Obra</label>
                <select value={mType} onChange={(e) => setMType(e.target.value as CslItemType)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}>
                  <option value="article-journal">Artigo Científico (Periódico)</option>
                  <option value="book">Livro / Monografia</option>
                  <option value="chapter">Capítulo de Livro</option>
                  <option value="paper-conference">Comunicação em Congresso</option>
                  <option value="thesis">Dissertação / Tese</option>
                  <option value="webpage">Website / Documento Digital</option>
                  <option value="legislation">Legislação / Norma</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Ano de Publicação</label>
                <input type="text" value={mYear} onChange={(e) => setMYear(e.target.value)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Autores (separe múltiplos com ;)</label>
                <input type="text" value={mAuthors} onChange={(e) => setMAuthors(e.target.value)} placeholder="Ex: Silva, Maria; Costa, João" className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Título Completo</label>
                <input type="text" required value={mTitle} onChange={(e) => setMTitle(e.target.value)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  {mType === 'article-journal' ? 'Revista / Periódico' : 'Editora / Instituição'}
                </label>
                <input type="text" value={mJournalOrPub} onChange={(e) => setMJournalOrPub(e.target.value)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">Local / Cidade (opcional para APA 7)</label>
                <input type="text" value={mPlace} onChange={(e) => setMPlace(e.target.value)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">Páginas (ex: 45–62)</label>
                <input type="text" value={mPages} onChange={(e) => setMPages(e.target.value)} className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div>
                <label className="block font-medium mb-1">DOI ou URL</label>
                <input type="text" value={mDoi} onChange={(e) => setMDoi(e.target.value)} placeholder="10.1000/..." className="w-full p-2 rounded border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }} />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button type="submit" className="flex items-center gap-1.5 px-4 py-2 rounded text-white font-semibold cursor-pointer" style={{ backgroundColor: 'var(--accent-ink)' }}>
                  <Plus className="w-3.5 h-3.5" /> Guardar na Biblioteca
                </button>
              </div>
            </form>
          )}

          {tab === 'importar' && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg border space-y-2" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-semibold flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[var(--accent-ink)]" /> Busca Automática por DOI (Crossref) ou ISBN (OpenLibrary)
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    placeholder="Ex: 10.1037/amp0000123 ou 9780143126560"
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

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">Colar BibTeX (.bib) ou RIS (.ris)</label>
                  <button
                    type="button"
                    onClick={handleDownloadBib}
                    className="flex items-center gap-1 text-[11px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> Exportar Biblioteca (.bib)
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="@article{silva2024, author={Silva, Maria}, title={...}, journal={...}, year={2024}}"
                  className="w-full p-2.5 rounded border font-code text-[11.5px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    onClick={handleImportBulk}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-ink)' }}
                  >
                    <Upload className="w-3.5 h-3.5" /> Importar Registos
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
