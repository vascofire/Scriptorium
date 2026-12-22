import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Compass,
  FileEdit,
  FilePlus2,
  FileText,
  GraduationCap,
  LayoutTemplate,
  Lock,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import { DEFAULT_WORK_MODES } from '../data/academicCatalog';
import { ARTICLE_TEMPLATES } from '../data/editorialData';
import { DISSERTATION_SCHEMES } from '../data/editorialData';
import type { DocumentLaunchTarget, WorkModeId, WritingStyleId } from '../types/editor';
import { getLocalizedWorkMode } from '../utils/i18n';

export interface NewDocumentCreationRequest {
  kind: 'mode' | 'template';
  modeId: WorkModeId;
  templateId?: string;
  title: string;
  author?: string;
  institution?: string;
  writingStyleId?: WritingStyleId;
  category: string;
  useGuidedStructure: boolean;
  launchTarget: DocumentLaunchTarget;
  createAsMultiFileProject?: boolean;
}

interface NewDocumentModalProps {
  open: boolean;
  presetKey?: string | null;
  currentDocTitle: string;
  currentDirty: boolean;
  onSaveCurrentBeforeNew: () => Promise<boolean> | boolean;
  onClose: () => void;
  onCreate: (req: NewDocumentCreationRequest) => void;
}

type GalleryFilter = 'todos' | 'academicos' | 'editorial' | 'modelos';

interface GalleryCardItem {
  key: string;
  kind: 'mode' | 'template';
  modeId: WorkModeId;
  templateId?: string;
  title: string;
  subtitle: string;
  category: string;
  badge: string;
  isAcademic: boolean;
  previewSections: string[];
  defaultTitle: string;
  defaultLaunch: DocumentLaunchTarget;
}

function extractPreviewSectionsFromHtml(html: string): string[] {
  const matches = Array.from(html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi))
    .map((m) => m[1].replace(/<[^>]+>/g, '').trim())
    .filter(Boolean);
  return matches.slice(0, 4);
}

export const NewDocumentModal: React.FC<NewDocumentModalProps> = ({
  open,
  presetKey,
  currentDocTitle,
  currentDirty,
  onSaveCurrentBeforeNew,
  onClose,
  onCreate,
}) => {
  const { pick, uiLocale } = useUiLocale();

  const galleryItems = useMemo<GalleryCardItem[]>(() => {
    const modeCards: GalleryCardItem[] = DEFAULT_WORK_MODES.map((m) => {
      const locMode = getLocalizedWorkMode(uiLocale, m.id, m);
      return {
        key: `mode:${m.id}`,
        kind: 'mode',
        modeId: m.id,
        title: locMode.name,
        subtitle: locMode.description,
        category: m.isAcademic
          ? pick('Académico', 'Academic')
          : m.id === 'livre'
          ? pick('Geral', 'General')
          : pick('Dissertação', 'Dissertation'),
        badge: m.isAcademic
          ? pick('Académico', 'Academic')
          : m.id === 'livre'
          ? pick('Livre', 'Freeform')
          : pick('Editorial', 'Editorial'),
        isAcademic: m.isAcademic,
        previewSections: m.requiredSections.slice(0, 4),
        defaultTitle: '',
        defaultLaunch: m.isAcademic ? 'plan' : 'edit',
      };
    });

    const templateCards: GalleryCardItem[] = ARTICLE_TEMPLATES.filter((t) => t.id !== 'blank').map(
      (tpl) => ({
        key: `template:${tpl.id}`,
        kind: 'template',
        modeId: tpl.workMode || 'web',
        templateId: tpl.id,
        title: pick(tpl.name, tpl.nameEn || tpl.name),
        subtitle: pick(tpl.description, tpl.descriptionEn || tpl.description),
        category: pick(tpl.category, tpl.categoryEn || tpl.category),
        badge: pick(tpl.category, tpl.categoryEn || tpl.category),
        isAcademic: false,
        previewSections: extractPreviewSectionsFromHtml(tpl.html),
        defaultTitle: '',
        defaultLaunch: 'edit',
      })
    );

    return [...modeCards, ...templateCards];
  }, [uiLocale, pick]);

  const [filter, setFilter] = useState<GalleryFilter>('todos');
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('mode:monografia');
  const [docTitle, setDocTitle] = useState('');
  const [docAuthor, setDocAuthor] = useState('');
  const [docInstitution, setDocInstitution] = useState('');
  const [writingStyleId, setWritingStyleId] = useState<WritingStyleId>('esquema-1');
  const [useGuidedStructure, setUseGuidedStructure] = useState(true);
  const [createAsMultiFileProject, setCreateAsMultiFileProject] = useState(true);
  const [launchTarget, setLaunchTarget] = useState<DocumentLaunchTarget>('edit');
  const [savedBeforeCreate, setSavedBeforeCreate] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initialKey =
      presetKey && galleryItems.some((item) => item.key === presetKey)
        ? presetKey
        : 'mode:monografia';
    const item = galleryItems.find((g) => g.key === initialKey) || galleryItems[0];
    const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === item.modeId) || DEFAULT_WORK_MODES[0];
    setFilter('todos');
    setSearch('');
    setSelectedKey(item.key);
    setDocTitle('');
    setDocAuthor('');
    setDocInstitution('');
    setWritingStyleId(modeDef.defaultStyleId);
    setUseGuidedStructure(item.modeId !== 'livre');
    setCreateAsMultiFileProject(item.modeId === 'tese-artigos');
    setLaunchTarget(item.defaultLaunch);
    setSavedBeforeCreate(false);
  }, [open, presetKey, galleryItems]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return galleryItems.filter((item) => {
      if (filter === 'academicos' && !item.isAcademic) return false;
      if (filter === 'editorial' && (item.isAcademic || item.kind === 'template')) return false;
      if (filter === 'modelos' && item.kind !== 'template') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.previewSections.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [galleryItems, filter, search]);

  const academicCount = useMemo(
    () => galleryItems.filter((item) => item.isAcademic).length,
    [galleryItems]
  );
  const editorialCount = useMemo(
    () => galleryItems.filter((item) => !item.isAcademic && item.kind !== 'template').length,
    [galleryItems]
  );
  const templateCount = useMemo(
    () => galleryItems.filter((item) => item.kind === 'template').length,
    [galleryItems]
  );

  if (!open) return null;

  const selectedItem =
    galleryItems.find((item) => item.key === selectedKey) || galleryItems[0];

  const handleSelectCard = (item: GalleryCardItem) => {
    const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === item.modeId) || DEFAULT_WORK_MODES[0];
    setSelectedKey(item.key);
    setWritingStyleId(modeDef.defaultStyleId);
    setLaunchTarget(item.defaultLaunch);
    setUseGuidedStructure(item.modeId !== 'livre');
    setCreateAsMultiFileProject(item.modeId === 'tese-artigos');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      kind: selectedItem.kind,
      modeId: selectedItem.modeId,
      templateId: selectedItem.templateId,
      title: docTitle.trim(),
      author: docAuthor.trim(),
      institution: docInstitution.trim(),
      writingStyleId,
      category: selectedItem.category,
      useGuidedStructure:
        selectedItem.kind === 'template'
          ? true
          : selectedItem.modeId === 'livre'
          ? false
          : useGuidedStructure,
      launchTarget,
      createAsMultiFileProject:
        selectedItem.kind === 'mode' && selectedItem.modeId === 'tese-artigos'
          ? createAsMultiFileProject
          : false,
    });
  };

  const rawSelectedModeDef =
    DEFAULT_WORK_MODES.find((m) => m.id === selectedItem.modeId) || DEFAULT_WORK_MODES[0];
  const selectedModeDef = getLocalizedWorkMode(uiLocale, rawSelectedModeDef.id, rawSelectedModeDef);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-label={pick('Novo Documento — Modelos e Modos', 'New Document — Templates & Modes')}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-5xl h-[90vh] max-h-[820px] rounded-xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-paper)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Top Word-style Backstage Header */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="p-2 rounded-lg shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
            >
              <FilePlus2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-editorial-display text-base sm:text-lg font-semibold leading-tight truncate">
                {pick('Novo Documento — Modelos & Modos', 'New Document — Templates & Modes')}
              </h2>
              <p className="text-[14.5px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 truncate">
                <Lock className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                <span>
                  {pick(
                    'O modo escolhido fica fixo neste arquivo e orienta estrutura, normas e assistente.',
                    'The selected mode is locked to this document and guides structure, standards, and assistant.'
                  )}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar janela de novo documento', 'Close new document dialog')}
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unsaved Changes Guard */}
        {currentDirty && !savedBeforeCreate && (
          <div
            className="px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-sm shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0" />
              <span className="text-[var(--text-ink)] truncate">
                {pick(
                  `O documento atual (${currentDocTitle || 'Sem título'}) tem alterações por guardar.`,
                  `The current document (${currentDocTitle || 'Untitled'}) has unsaved changes.`
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await onSaveCurrentBeforeNew();
                if (ok) setSavedBeforeCreate(true);
              }}
              className="px-2.5 py-1 rounded border text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90 shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent-ink)',
              }}
            >
              <Save className="w-3 h-3" />
              <span>{pick('Guardar atual antes', 'Save current first')}</span>
            </button>
          </div>
        )}

        {/* Filter Bar & Search */}
        <div
          className="px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={pick('Filtrar modelos', 'Filter templates')}>
            {(
              [
                { id: 'todos', label: pick('Todos os modelos', 'All templates') },
                { id: 'academicos', label: pick(`Académicos (${academicCount})`, `Academic (${academicCount})`) },
                { id: 'editorial', label: pick(`Website & Livre (${editorialCount})`, `Website & Freeform (${editorialCount})`) },
                { id: 'modelos', label: pick(`Artigos Prontos (${templateCount})`, `Ready Articles (${templateCount})`) },
              ] as { id: GalleryFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[var(--accent-ink)] text-white'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pick('Procurar modelo ou secção…', 'Search template or section…')}
              aria-label={pick('Procurar modelo', 'Search template')}
              className="w-full pl-8 pr-2.5 py-1.5 rounded border text-sm"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>
        </div>

        {/* Main Gallery + Configuration Split */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left: Word-style Thumbnail Card Gallery */}
          <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5">
            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-sm text-[var(--text-subtle)]">
                {pick(`Nenhum modelo encontrado para “${search}”.`, `No templates found for “${search}”.`)}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredItems.map((item) => {
                  const isSelected = item.key === selectedKey;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      data-newdoc-card={item.key}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectCard(item)}
                      className={`group text-left rounded-lg border p-3 transition-all flex flex-col cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-[var(--accent-ink)] border-[var(--accent-ink)]'
                          : 'hover:border-[var(--border-strong)]'
                      }`}
                      style={{
                        backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: isSelected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      }}
                    >
                      {/* Miniature A4 Document Sheet Thumbnail (Word-style) */}
                      <div
                        className="w-full h-28 rounded border p-2.5 mb-2.5 flex flex-col justify-between overflow-hidden relative"
                        style={{
                          backgroundColor: 'var(--bg-paper)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="text-[12.5px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--accent-ink)',
                            }}
                          >
                            {item.badge}
                          </span>
                          {item.isAcademic ? (
                            <GraduationCap
                              className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0"
                              aria-hidden="true"
                            />
                          ) : item.kind === 'template' ? (
                            <LayoutTemplate
                              className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <BookOpen
                              className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>

                        <div className="space-y-1 my-1">
                          {item.previewSections.slice(0, 3).map((sec, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] truncate"
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    idx === 0 ? 'var(--accent-ink)' : 'var(--border-strong)',
                                }}
                              />
                              <span className="truncate font-medium">{sec}</span>
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-1 opacity-55">
                          <span
                            className="h-1 flex-1 rounded-full"
                            style={{ backgroundColor: 'var(--border-hairline)' }}
                          />
                          <span
                            className="h-1 w-2/5 rounded-full"
                            style={{ backgroundColor: 'var(--border-hairline)' }}
                          />
                        </div>

                        {isSelected && (
                          <span
                            className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow-xs"
                            style={{ backgroundColor: 'var(--accent-ink)' }}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>

                      {/* Card Title & Summary */}
                      <div className="font-semibold text-sm text-[var(--text-ink)] leading-snug">
                        {item.title}
                      </div>
                      <p className="text-[14px] text-[var(--text-muted)] mt-1 line-clamp-2 leading-relaxed">
                        {item.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Creation Options & Open Preference Panel */}
          <aside
            className="w-full lg:w-[360px] shrink-0 border-t lg:border-t-0 lg:border-l flex flex-col min-h-0 overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Selected Model Summary */}
              <div
                className="p-3 rounded-lg border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold uppercase tracking-wide text-[var(--accent-ink)]">
                    {pick('Modelo selecionado', 'Selected template')}
                  </span>
                  <span className="font-code text-[13px] text-[var(--text-subtle)] flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>{selectedModeDef.shortName}</span>
                  </span>
                </div>
                <div className="text-sm font-semibold text-[var(--text-ink)]">
                  {selectedItem.title}
                </div>
                <p className="text-[14px] text-[var(--text-muted)] leading-relaxed">
                  {selectedItem.subtitle}
                </p>
              </div>

              {/* Document Title */}
              <div>
                <label
                  htmlFor="newDocTitleInput"
                  className="block text-sm font-semibold text-[var(--text-ink)] mb-1"
                >
                  {pick('Título do documento', 'Document title')}
                </label>
                <input
                  id="newDocTitleInput"
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder={pick('Ex.: O impacto da leitura crítica…', 'E.g., The impact of critical reading…')}
                  className="w-full px-3 py-2 rounded-md border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-ink)',
                  }}
                />
                <p className="text-[13.5px] text-[var(--text-subtle)] mt-1">
                  {pick(
                    'Opcional agora — pode definir ou ajustar o título durante a planificação ou edição.',
                    'Optional now — you can set or adjust the title during planning or editing.'
                  )}
                </p>
              </div>

              {/* Per-document Identity (Author & Institution) + Rhetorical Scheme */}
              <div className="grid grid-cols-1 gap-2.5">
                <div>
                  <label
                    htmlFor="newDocAuthorInput"
                    className="block text-sm font-semibold text-[var(--text-ink)] mb-1"
                  >
                    {pick('Autor(a)', 'Author')}
                  </label>
                  <input
                    id="newDocAuthorInput"
                    type="text"
                    value={docAuthor}
                    onChange={(e) => setDocAuthor(e.target.value)}
                    placeholder={pick('Ex.: Maria Silva', 'E.g., Maria Silva')}
                    className="w-full px-3 py-1.5 rounded-md border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="newDocInstitutionInput"
                    className="block text-sm font-semibold text-[var(--text-ink)] mb-1"
                  >
                    {pick('Instituição', 'Institution')}
                  </label>
                  <input
                    id="newDocInstitutionInput"
                    type="text"
                    value={docInstitution}
                    onChange={(e) => setDocInstitution(e.target.value)}
                    placeholder={pick('Ex.: Universidade de Lisboa', 'E.g., University of Lisbon')}
                    className="w-full px-3 py-1.5 rounded-md border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="newDocSchemeSelect"
                    className="block text-sm font-semibold text-[var(--text-ink)] mb-1"
                  >
                    {pick('Esquema retórico inicial', 'Initial rhetorical scheme')}
                  </label>
                  <select
                    id="newDocSchemeSelect"
                    value={writingStyleId}
                    onChange={(e) => setWritingStyleId(e.target.value as WritingStyleId)}
                    className="w-full px-3 py-1.5 rounded-md border text-sm cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    {DISSERTATION_SCHEMES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.number} · {s.title}
                      </option>
                    ))}
                    <option value="informativo">
                      {pick('Artigo Informativo / Editorial', 'Informative / Editorial Article')}
                    </option>
                  </select>
                  <p className="text-[13px] text-[var(--text-subtle)] mt-0.5">
                    {pick(
                      'Pode variar livremente durante a escrita no painel do assistente.',
                      'You can switch freely anytime from the assistant panel.'
                    )}
                  </p>
                </div>
              </div>

              {/* Thesis by Articles: Multi-file Compilation Workspace Toggle */}
              {selectedItem.kind === 'mode' && selectedItem.modeId === 'tese-artigos' && (
                <label
                  className="flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer"
                  style={{
                    backgroundColor: createAsMultiFileProject
                      ? 'var(--accent-soft)'
                      : 'var(--bg-elevated)',
                    borderColor: createAsMultiFileProject
                      ? 'var(--accent-ink)'
                      : 'var(--border-hairline)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={createAsMultiFileProject}
                    onChange={(e) => setCreateAsMultiFileProject(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent-ink)]"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--accent-ink)]">
                      {pick(
                        'Criar como projeto multi-ficheiro (capítulos/artigos integrados)',
                        'Create as multi-file project (integrated article chapters)'
                      )}
                    </div>
                    <p className="text-[13.5px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {pick(
                        'Organiza 6 ficheiros separados (Introdução Geral, Artigos 1–3 IMRaD, Discussão Integrada e Conclusões) com compilação única ou exportação isolada por artigo.',
                        'Sets up 6 separate files (General Intro, IMRaD Articles 1–3, Integrated Discussion, Conclusions) for full thesis compilation or standalone article export.'
                      )}
                    </p>
                  </div>
                </label>
              )}

              {/* Initial Page Content Choice (for Mode cards other than Livre and multi-file tese-artigos) */}
              {selectedItem.kind === 'mode' &&
                selectedItem.modeId !== 'livre' &&
                !(selectedItem.modeId === 'tese-artigos' && createAsMultiFileProject) && (
                <div className="space-y-1.5">
                  <div className="text-sm font-semibold text-[var(--text-ink)]">
                    {pick('Conteúdo inicial da folha', 'Initial page content')}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setUseGuidedStructure(true)}
                      className={`p-2 rounded-md border text-left text-[14px] cursor-pointer transition-colors ${
                        useGuidedStructure
                          ? 'border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>{pick('Estrutura guiada', 'Guided outline')}</span>
                      </div>
                      <div className="text-[13px] font-normal opacity-85 mt-0.5">
                        {pick('Secções do modelo', 'Template sections')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseGuidedStructure(false)}
                      className={`p-2 rounded-md border text-left text-[14px] cursor-pointer transition-colors ${
                        !useGuidedStructure
                          ? 'border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>{pick('Folha em branco', 'Blank page')}</span>
                      </div>
                      <div className="text-[13px] font-normal opacity-85 mt-0.5">
                        {pick('Começar do zero', 'Start from scratch')}
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Prominent Open Mode Choice: Large Planning Window vs Direct Editor */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-[var(--text-ink)]">
                  {pick('Como deseja abrir este documento?', 'How would you like to open this document?')}
                </div>

                <button
                  type="button"
                  data-launch-option="plan"
                  aria-pressed={launchTarget === 'plan'}
                  onClick={() => setLaunchTarget('plan')}
                  className={`w-full p-3 rounded-lg border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                    launchTarget === 'plan'
                      ? 'ring-1 ring-[var(--accent-ink)] border-[var(--accent-ink)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Compass
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      launchTarget === 'plan' ? 'text-[var(--accent-ink)]' : 'text-[var(--text-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--text-ink)]">
                      {pick('Planificar antes (Janela grande do assistente)', 'Plan first (Expanded assistant studio)')}
                    </div>
                    <p className="text-[14px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {pick(
                        'Abre o estúdio amplo de Bússola, Ideias, 20Q e Esquemas antes de redigir.',
                        'Opens the wide Compass, Ideas, 20Q, and Schemes studio before drafting.'
                      )}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-launch-option="edit"
                  aria-pressed={launchTarget === 'edit'}
                  onClick={() => setLaunchTarget('edit')}
                  className={`w-full p-3 rounded-lg border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                    launchTarget === 'edit'
                      ? 'ring-1 ring-[var(--accent-ink)] border-[var(--accent-ink)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <FileEdit
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      launchTarget === 'edit' ? 'text-[var(--accent-ink)]' : 'text-[var(--text-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--text-ink)]">
                      {pick('Abrir direto no modo de edição', 'Open directly in editor mode')}
                    </div>
                    <p className="text-[14px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {pick(
                        'Entra imediatamente na folha WYSIWYG pronta a escrever.',
                        'Jumps straight into the WYSIWYG writing sheet.'
                      )}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Footer CTA Buttons */}
            <div
              className="px-4 sm:px-5 py-3 border-t flex items-center justify-end gap-2 shrink-0"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-ink)' }}
              >
                {pick('Cancelar', 'Cancel')}
              </button>
              <button
                type="submit"
                data-newdoc-submit="true"
                className="px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer hover:opacity-90 flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent-ink)' }}
              >
                {launchTarget === 'plan' ? (
                  <>
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{pick('Criar e planificar', 'Create & plan')}</span>
                  </>
                ) : (
                  <>
                    <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{pick('Criar e editar', 'Create & edit')}</span>
                  </>
                )}
              </button>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
};
