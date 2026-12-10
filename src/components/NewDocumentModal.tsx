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
import { DEFAULT_WORK_MODES } from '../data/academicCatalog';
import { ARTICLE_TEMPLATES } from '../data/editorialData';
import type { DocumentLaunchTarget, WorkModeId } from '../types/editor';

export interface NewDocumentCreationRequest {
  kind: 'mode' | 'template';
  modeId: WorkModeId;
  templateId?: string;
  title: string;
  category: string;
  useGuidedStructure: boolean;
  launchTarget: DocumentLaunchTarget;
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
  const galleryItems = useMemo<GalleryCardItem[]>(() => {
    const modeCards: GalleryCardItem[] = DEFAULT_WORK_MODES.map((m) => ({
      key: `mode:${m.id}`,
      kind: 'mode',
      modeId: m.id,
      title: m.name,
      subtitle: m.description,
      category: m.isAcademic ? 'Académico' : m.id === 'livre' ? 'Geral' : 'Dissertação',
      badge: m.isAcademic ? 'Académico' : m.id === 'livre' ? 'Livre' : 'Editorial',
      isAcademic: m.isAcademic,
      previewSections: m.requiredSections.slice(0, 4),
      defaultTitle: '',
      defaultLaunch: m.isAcademic ? 'plan' : 'edit',
    }));

    const templateCards: GalleryCardItem[] = ARTICLE_TEMPLATES.filter((t) => t.id !== 'blank').map(
      (tpl) => ({
        key: `template:${tpl.id}`,
        kind: 'template',
        modeId: tpl.workMode || 'web',
        templateId: tpl.id,
        title: tpl.name,
        subtitle: tpl.description,
        category: tpl.category,
        badge: tpl.category,
        isAcademic: false,
        previewSections: extractPreviewSectionsFromHtml(tpl.html),
        defaultTitle: '',
        defaultLaunch: 'edit',
      })
    );

    return [...modeCards, ...templateCards];
  }, []);

  const [filter, setFilter] = useState<GalleryFilter>('todos');
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('mode:web');
  const [docTitle, setDocTitle] = useState('');
  const [useGuidedStructure, setUseGuidedStructure] = useState(true);
  const [launchTarget, setLaunchTarget] = useState<DocumentLaunchTarget>('edit');
  const [savedBeforeCreate, setSavedBeforeCreate] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initialKey =
      presetKey && galleryItems.some((item) => item.key === presetKey)
        ? presetKey
        : 'mode:web';
    const item = galleryItems.find((g) => g.key === initialKey) || galleryItems[0];
    setFilter('todos');
    setSearch('');
    setSelectedKey(item.key);
    setDocTitle('');
    setUseGuidedStructure(item.modeId !== 'livre');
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

  if (!open) return null;

  const selectedItem =
    galleryItems.find((item) => item.key === selectedKey) || galleryItems[0];

  const handleSelectCard = (item: GalleryCardItem) => {
    setSelectedKey(item.key);
    setLaunchTarget(item.defaultLaunch);
    setUseGuidedStructure(item.modeId !== 'livre');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      kind: selectedItem.kind,
      modeId: selectedItem.modeId,
      templateId: selectedItem.templateId,
      title: docTitle.trim(),
      category: selectedItem.category,
      useGuidedStructure:
        selectedItem.kind === 'template'
          ? true
          : selectedItem.modeId === 'livre'
          ? false
          : useGuidedStructure,
      launchTarget,
    });
  };

  const selectedModeDef =
    DEFAULT_WORK_MODES.find((m) => m.id === selectedItem.modeId) || DEFAULT_WORK_MODES[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-label="Novo Documento — Modelos e Modos"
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
                Novo Documento — Modelos &amp; Modos
              </h2>
              <p className="text-[11.5px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 truncate">
                <Lock className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                <span>
                  O modo escolhido fica fixo neste arquivo e orienta estrutura, normas e assistente.
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de novo documento"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unsaved Changes Guard */}
        {currentDirty && !savedBeforeCreate && (
          <div
            className="px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0" />
              <span className="text-[var(--text-ink)] truncate">
                O documento atual ({currentDocTitle || 'Sem título'}) tem alterações por guardar.
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await onSaveCurrentBeforeNew();
                if (ok) setSavedBeforeCreate(true);
              }}
              className="px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90 shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent-ink)',
              }}
            >
              <Save className="w-3 h-3" />
              <span>Guardar atual antes</span>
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
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Filtrar modelos">
            {(
              [
                { id: 'todos', label: 'Todos os modelos' },
                { id: 'academicos', label: 'Académicos (5)' },
                { id: 'editorial', label: 'Website & Livre (2)' },
                { id: 'modelos', label: 'Artigos Prontos (7)' },
              ] as { id: GalleryFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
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
              placeholder="Procurar modelo ou secção…"
              aria-label="Procurar modelo"
              className="w-full pl-8 pr-2.5 py-1.5 rounded border text-xs"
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
              <div className="py-12 text-center text-xs text-[var(--text-subtle)]">
                Nenhum modelo encontrado para “{search}”.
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
                            className="text-[9.5px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded"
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
                              className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] truncate"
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
                      <div className="font-semibold text-xs text-[var(--text-ink)] leading-snug">
                        {item.title}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1 line-clamp-2 leading-relaxed">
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
            className="w-full lg:w-[360px] shrink-0 border-t lg:border-t-0 lg:border-l p-4 sm:p-5 flex flex-col justify-between gap-4 overflow-y-auto"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="space-y-4">
              {/* Selected Model Summary */}
              <div
                className="p-3 rounded-lg border space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--accent-ink)]">
                    Modelo selecionado
                  </span>
                  <span className="font-code text-[10px] text-[var(--text-subtle)] flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>{selectedModeDef.shortName}</span>
                  </span>
                </div>
                <div className="text-sm font-semibold text-[var(--text-ink)]">
                  {selectedItem.title}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {selectedItem.subtitle}
                </p>
              </div>

              {/* Document Title */}
              <div>
                <label
                  htmlFor="newDocTitleInput"
                  className="block text-xs font-semibold text-[var(--text-ink)] mb-1"
                >
                  Título do documento
                </label>
                <input
                  id="newDocTitleInput"
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Ex.: O impacto da leitura crítica…"
                  className="w-full px-3 py-2 rounded-md border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-ink)',
                  }}
                />
                <p className="text-[10.5px] text-[var(--text-subtle)] mt-1">
                  Opcional agora — pode definir ou ajustar o título durante a planificação ou edição.
                </p>
              </div>

              {/* Initial Page Content Choice (for Mode cards other than Livre) */}
              {selectedItem.kind === 'mode' && selectedItem.modeId !== 'livre' && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--text-ink)]">
                    Conteúdo inicial da folha
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setUseGuidedStructure(true)}
                      className={`p-2 rounded-md border text-left text-[11px] cursor-pointer transition-colors ${
                        useGuidedStructure
                          ? 'border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>Estrutura guiada</span>
                      </div>
                      <div className="text-[10px] font-normal opacity-85 mt-0.5">
                        Secções do modelo
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseGuidedStructure(false)}
                      className={`p-2 rounded-md border text-left text-[11px] cursor-pointer transition-colors ${
                        !useGuidedStructure
                          ? 'border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>Folha em branco</span>
                      </div>
                      <div className="text-[10px] font-normal opacity-85 mt-0.5">
                        Começar do zero
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Prominent Open Mode Choice: Large Planning Window vs Direct Editor */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--text-ink)]">
                  Como deseja abrir este documento?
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
                    <div className="text-xs font-semibold text-[var(--text-ink)]">
                      Planificar antes (Janela grande do assistente)
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      Abre o estúdio amplo de Bússola, Ideias, 20Q e Esquemas antes de redigir.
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
                    <div className="text-xs font-semibold text-[var(--text-ink)]">
                      Abrir direto no modo de edição
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      Entra imediatamente na folha WYSIWYG pronta a escrever.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Footer CTA Buttons */}
            <div
              className="pt-3 border-t flex items-center justify-end gap-2 shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-ink)' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-newdoc-submit="true"
                className="px-4 py-2 rounded-md text-xs font-semibold text-white cursor-pointer hover:opacity-90 flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent-ink)' }}
              >
                {launchTarget === 'plan' ? (
                  <>
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Criar e planificar</span>
                  </>
                ) : (
                  <>
                    <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Criar e editar</span>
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
