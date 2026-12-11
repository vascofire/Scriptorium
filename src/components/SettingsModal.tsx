import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  FolderOpen,
  GraduationCap,
  Lock,
  Monitor,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  SpellCheck2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CITATION_STYLES_META as CITATION_STYLE_DEFS,
  DEFAULT_METHODOLOGIES,
  DEFAULT_WORK_MODES,
} from '../data/academicCatalog';
import { DISSERTATION_SCHEMES } from '../data/editorialData';
import type {
  CitationStyleId,
  EditorFontFamilyId,
  EditorSettings,
  EquationFractionSize,
  InstitutionProfile,
  LanguageVariant,
  MethodologyId,
  OrthographyMode,
  OutputFormat,
  PreviewKind,
  ThemeMode,
  UiLocale,
  ViewMode,
  WorkModeId,
  WritingStyleId,
} from '../types/editor';
import {
  DEFAULT_EDITOR_SETTINGS,
  filterSettingsCategories,
  resolveFontFamilyCss,
  type SettingsCategoryId,
  VALID_EDITOR_FONTS,
} from '../utils/appSettings';
import { clampZoom, DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM } from '../utils/editorZoom';

export interface UnifiedSettingsSnapshot {
  editorSettings: EditorSettings;
  theme: ThemeMode;
  zoom: number;
  view: ViewMode;
  previewKind: PreviewKind;
  numberedSections: boolean;
  focusMode: boolean;
  zenMode: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
  activeStyleId: WritingStyleId;
  uiLocale: UiLocale;
  language: LanguageVariant;
  orthography: OrthographyMode;
  workMode: WorkModeId;
  profileId: string;
  citationStyle: CitationStyleId;
  methodology: MethodologyId;
  apaPaperVariant: 'student' | 'professional';
  apaPaperSizeOverride: 'A4' | 'Letter';
  defaultAuthor: string;
  defaultInstitution: string;
}

interface SettingsModalProps {
  open: boolean;
  initialSnapshot: UnifiedSettingsSnapshot;
  allProfiles: InstitutionProfile[];
  hasCentralFolder: boolean;
  fsSupported: boolean;
  onClose: () => void;
  onApply: (next: UnifiedSettingsSnapshot, closeAfter: boolean) => void;
  onOpenFolder: () => void;
  onOpenProfileModal: () => void;
  onResetPanelWidths: () => void;
  onClearAutosaveDraft: () => void;
  onFactoryReset: () => void;
}

const CATEGORY_ICONS: Record<SettingsCategoryId, React.ReactNode> = {
  geral: <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />,
  visualizacao: <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />,
  revisao: <SpellCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
  guardar: <Save className="w-4 h-4 shrink-0" aria-hidden="true" />,
  academico: <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />,
  avancado: <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />,
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialSnapshot,
  allProfiles,
  hasCentralFolder,
  fsSupported,
  onClose,
  onApply,
  onOpenFolder,
  onOpenProfileModal,
  onResetPanelWidths,
  onClearAutosaveDraft,
  onFactoryReset,
}) => {
  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>('geral');
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<UnifiedSettingsSnapshot>(initialSnapshot);
  const [dirtyLocal, setDirtyLocal] = useState(false);
  const [inlineMsg, setInlineMsg] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(initialSnapshot);
      setDirtyLocal(false);
      setInlineMsg(null);
      setConfirmResetAll(false);
    }
  }, [open, initialSnapshot]);

  const filteredCategories = useMemo(
    () => filterSettingsCategories(searchQuery),
    [searchQuery]
  );

  useEffect(() => {
    if (
      filteredCategories.length > 0 &&
      !filteredCategories.some((c) => c.id === activeCategory)
    ) {
      setActiveCategory(filteredCategories[0].id);
    }
  }, [filteredCategories, activeCategory]);

  if (!open) return null;

  const updateDraft = (updater: (prev: UnifiedSettingsSnapshot) => UnifiedSettingsSnapshot) => {
    setDraft((prev) => updater(prev));
    setDirtyLocal(true);
    setInlineMsg(null);
  };

  const updateEditor = (patch: Partial<EditorSettings>) => {
    updateDraft((prev) => ({
      ...prev,
      editorSettings: { ...prev.editorSettings, ...patch },
    }));
  };

  const currentDisplayKey =
    draft.view === 'preview'
      ? draft.previewKind === 'markdown'
        ? 'markdown'
        : 'paged'
      : draft.view;

  const setDisplayKey = (key: string) => {
    updateDraft((prev) => {
      if (key === 'editor') return { ...prev, view: 'editor' };
      if (key === 'split') return { ...prev, view: 'split' };
      if (key === 'markdown') return { ...prev, view: 'preview', previewKind: 'markdown' };
      return { ...prev, view: 'preview', previewKind: 'paged' };
    });
  };

  const handleResetCurrentSection = () => {
    const def = DEFAULT_EDITOR_SETTINGS();
    if (activeCategory === 'geral') {
      updateDraft((prev) => ({
        ...prev,
        uiLocale: 'pt',
        theme: 'light',
        language: 'pt-PT',
        orthography: 'ao90',
      }));
    } else if (activeCategory === 'visualizacao') {
      updateDraft((prev) => ({
        ...prev,
        view: 'editor',
        previewKind: 'paged',
        zoom: DEFAULT_ZOOM,
        numberedSections: false,
        focusMode: false,
        zenMode: false,
        leftOpen: true,
        rightOpen: true,
        editorSettings: {
          ...prev.editorSettings,
          editorFontFamily: def.editorFontFamily,
          editorFontSizePx: def.editorFontSizePx,
          editorLineHeight: def.editorLineHeight,
          editorMaxWidthPx: def.editorMaxWidthPx,
          equationFractionSize: def.equationFractionSize,
          showStatusMetrics: def.showStatusMetrics,
        },
      }));
    } else if (activeCategory === 'revisao') {
      updateDraft((prev) => ({
        ...prev,
        activeStyleId: def.defaultStyleId,
        editorSettings: {
          ...prev.editorSettings,
          spellcheckEnabled: def.spellcheckEnabled,
          orthographyCheckEnabled: def.orthographyCheckEnabled,
          liveAnalysisEnabled: def.liveAnalysisEnabled,
          inlineIssueHighlights: def.inlineIssueHighlights,
          defaultStyleId: def.defaultStyleId,
        },
      }));
    } else if (activeCategory === 'guardar') {
      updateEditor({
        autosaveEnabled: def.autosaveEnabled,
        autosaveIntervalSec: def.autosaveIntervalSec,
        maxVersionHistory: def.maxVersionHistory,
        defaultOutputFormat: def.defaultOutputFormat,
      });
    } else if (activeCategory === 'academico') {
      updateDraft((prev) => ({
        ...prev,
        profileId: 'apa-7-student',
        citationStyle: 'apa-7',
        apaPaperVariant: 'student',
        apaPaperSizeOverride: 'A4',
        methodology: 'qualitativa',
      }));
    }
    setInlineMsg('Predefinições da secção repostas no rascunho. Clique em OK para guardar.');
  };

  const activeCategoryMeta =
    filteredCategories.find((c) => c.id === activeCategory) || filteredCategories[0];

  const selectCls =
    'w-full sm:w-72 px-3 py-1.5 rounded border text-xs cursor-pointer focus:outline-none';
  const inputCls = 'w-full sm:w-72 px-3 py-1.5 rounded border text-xs focus:outline-none';
  const controlStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  const SectionHeading: React.FC<{ title: string }> = ({ title }) => (
    <div
      className="pb-1.5 mb-3 border-b text-xs font-semibold tracking-wide text-[var(--accent-ink)]"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      {title}
    </div>
  );

  const CheckRow: React.FC<{
    id: string;
    label: string;
    hint?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }> = ({ id, label, hint, checked, onChange }) => (
    <label
      htmlFor={id}
      className="flex items-start gap-2.5 py-1 cursor-pointer select-none group"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 accent-[var(--accent-ink)] cursor-pointer shrink-0"
      />
      <span className="min-w-0">
        <span className="block text-xs font-medium text-[var(--text-ink)] group-hover:text-[var(--accent-ink)] transition-colors">
          {label}
        </span>
        {hint && (
          <span className="block text-[11px] text-[var(--text-subtle)] mt-0.5 leading-snug">
            {hint}
          </span>
        )}
      </span>
    </label>
  );

  const FieldRow: React.FC<{
    label: string;
    htmlFor?: string;
    hint?: string;
    children: React.ReactNode;
  }> = ({ label, htmlFor, hint, children }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1.5">
      <div className="min-w-0 pr-2">
        <label htmlFor={htmlFor} className="block text-xs font-medium text-[var(--text-ink)]">
          {label}
        </label>
        {hint && (
          <span className="block text-[11px] text-[var(--text-subtle)] leading-snug">{hint}</span>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Opções do Scriptorium"
    >
      <div
        className="w-full max-w-4xl h-[86vh] max-h-[760px] rounded-lg border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-paper)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Word-style Dialog Header */}
        <div
          className="flex items-center justify-between px-5 py-3 border-b shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
            <h2 className="font-editorial-display text-base font-semibold truncate">
              Opções do Scriptorium
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Opções do Scriptorium"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-Pane Word Options Layout */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Word-style Category Sidebar */}
          <aside
            aria-label="Categorias de configurações"
            className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r p-3 flex flex-col gap-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="settingsSearchInput" className="sr-only">
                Procurar nas configurações
              </label>
              <input
                id="settingsSearchInput"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Procurar opção…"
                className="w-full pl-8 pr-2.5 py-1.5 rounded border text-xs"
                style={controlStyle}
              />
            </div>

            <nav
              role="tablist"
              aria-label="Secções de opções"
              aria-orientation="vertical"
              className="flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto"
            >
              {filteredCategories.length === 0 ? (
                <div className="px-2.5 py-3 text-xs text-[var(--text-subtle)]">
                  Nenhuma categoria corresponde a “{searchQuery}”.
                </div>
              ) : (
                filteredCategories.map((cat) => {
                  const selected = cat.id === activeCategory;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-settings-tab={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-3 py-2 rounded text-left text-xs font-medium flex items-center gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {CATEGORY_ICONS[cat.id]}
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })
              )}
            </nav>
          </aside>

          {/* Right Scrollable Settings Content Pane */}
          <div className="flex-1 min-w-0 overflow-y-auto p-5 sm:p-6 space-y-6">
            {activeCategoryMeta && (
              <div
                className="flex items-start gap-2.5 pb-3 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="p-2 rounded bg-[var(--accent-soft)] text-[var(--accent-ink)] shrink-0">
                  {CATEGORY_ICONS[activeCategoryMeta.id]}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[var(--text-ink)]">
                    {activeCategoryMeta.label}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {activeCategoryMeta.subtitle}
                  </p>
                </div>
              </div>
            )}

            {/* 1. GERAL */}
            {activeCategory === 'geral' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title="Interface e Aparência" />
                  <div className="space-y-2">
                    <FieldRow
                      label="Idioma da interface"
                      htmlFor="opt-ui-locale"
                      hint="Altera os menus principais e botões de ação."
                    >
                      <select
                        id="opt-ui-locale"
                        value={draft.uiLocale}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, uiLocale: e.target.value as UiLocale }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="pt">Português (pt-PT)</option>
                        <option value="en">English (en)</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label="Esquema de cores (Tema)"
                      htmlFor="opt-theme"
                      hint="Cinza Suave reduz o brilho em sessões prolongadas."
                    >
                      <select
                        id="opt-theme"
                        value={draft.theme}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, theme: e.target.value as ThemeMode }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="light">Claro (Papel clássico)</option>
                        <option value="soft-gray">Cinza Suave (Anti-reflexo)</option>
                        <option value="dark">Escuro (Noturno)</option>
                        <option value="high-contrast">Alto Contraste (Acessibilidade AAA)</option>
                        <option value="auto">Automático (Seguir sistema)</option>
                      </select>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Escrita, Língua e Modo de Trabalho" />
                  <div className="space-y-2">
                    <FieldRow label="Variante linguística" htmlFor="opt-lang">
                      <select
                        id="opt-lang"
                        value={draft.language}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            language: e.target.value as LanguageVariant,
                          }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="pt-PT">Português Europeu (pt-PT)</option>
                        <option value="pt-BR">Português do Brasil (pt-BR)</option>
                        <option value="en">Inglês Académico (en)</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label="Acordo Ortográfico (pt-PT)"
                      htmlFor="opt-orthography"
                      hint="Orientação do corretor e verificação de consistência."
                    >
                      <select
                        id="opt-orthography"
                        value={draft.orthography}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            orthography: e.target.value as OrthographyMode,
                          }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="ao90">AO90 (ex.: ação, ótimo, projeto)</option>
                        <option value="pre-ao90">Pré-AO90 (ex.: acção, óptimo, projecto)</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label="Modo do documento"
                      hint="Escolhido ao criar o ficheiro; fixo durante a edição."
                    >
                      <div
                        id="opt-workmode"
                        className="w-full sm:w-72 px-3 py-1.5 rounded border text-xs flex items-center gap-2 text-[var(--text-muted)]"
                        style={controlStyle}
                      >
                        <Lock className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                        <span className="truncate font-medium text-[var(--text-ink)]">
                          {DEFAULT_WORK_MODES.find((m) => m.id === draft.workMode)?.name || draft.workMode}
                        </span>
                      </div>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Identidade de Autoria (Personalizar cópia)" />
                  <div className="space-y-2">
                    <FieldRow label="Nome do(a) autor(a)" htmlFor="opt-author">
                      <input
                        id="opt-author"
                        type="text"
                        value={draft.defaultAuthor}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, defaultAuthor: e.target.value }))
                        }
                        placeholder="Ex.: Maria Silva"
                        className={inputCls}
                        style={controlStyle}
                      />
                    </FieldRow>
                    <FieldRow label="Instituição padrão" htmlFor="opt-inst">
                      <input
                        id="opt-inst"
                        type="text"
                        value={draft.defaultInstitution}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, defaultInstitution: e.target.value }))
                        }
                        placeholder="Ex.: Universidade de Lisboa"
                        className={inputCls}
                        style={controlStyle}
                      />
                    </FieldRow>
                  </div>
                </section>
              </div>
            )}

            {/* 2. VISUALIZAÇÃO */}
            {activeCategory === 'visualizacao' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title="Vista do Documento e Zoom" />
                  <div className="space-y-2">
                    <FieldRow label="Vista de exibição" htmlFor="opt-view">
                      <select
                        id="opt-view"
                        value={currentDisplayKey}
                        onChange={(e) => setDisplayKey(e.target.value)}
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="editor">Folha de Edição (Escrita contínua)</option>
                        <option value="split">Vista Dividida (Folha + Pré-visualização)</option>
                        <option value="paged">Vista Paginada (Capa, margens e páginas)</option>
                        <option value="markdown">Código Markdown & YAML</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label="Nível de zoom da folha"
                      htmlFor="opt-zoom"
                      hint="Também ajustável na barra de estado ou Ctrl+/Ctrl-."
                    >
                      <div className="flex items-center gap-2.5 w-full sm:w-72">
                        <input
                          id="opt-zoom"
                          type="range"
                          min={MIN_ZOOM}
                          max={MAX_ZOOM}
                          step={5}
                          value={draft.zoom}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              zoom: clampZoom(Number(e.target.value)),
                            }))
                          }
                          className="flex-1 accent-[var(--accent-ink)] cursor-pointer"
                        />
                        <span className="font-code text-xs font-medium w-12 text-right tabular-nums">
                          {draft.zoom}%
                        </span>
                      </div>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Tipografia e Dimensão da Folha de Edição" />
                  <div className="space-y-2">
                    <FieldRow label="Tipo de letra na edição" htmlFor="opt-font">
                      <select
                        id="opt-font"
                        value={draft.editorSettings.editorFontFamily}
                        onChange={(e) =>
                          updateEditor({ editorFontFamily: e.target.value as EditorFontFamilyId })
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        {VALID_EDITOR_FONTS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </FieldRow>

                    <FieldRow label="Tamanho da letra (px)" htmlFor="opt-fontsize">
                      <div className="flex items-center gap-2.5 w-full sm:w-72">
                        <input
                          id="opt-fontsize"
                          type="range"
                          min={13}
                          max={22}
                          step={0.5}
                          value={draft.editorSettings.editorFontSizePx}
                          onChange={(e) =>
                            updateEditor({ editorFontSizePx: Number(e.target.value) })
                          }
                          className="flex-1 accent-[var(--accent-ink)] cursor-pointer"
                        />
                        <span className="font-code text-xs w-12 text-right tabular-nums">
                          {draft.editorSettings.editorFontSizePx}px
                        </span>
                      </div>
                    </FieldRow>

                    <FieldRow label="Espaçamento entre linhas" htmlFor="opt-lineheight">
                      <div className="flex items-center gap-2.5 w-full sm:w-72">
                        <input
                          id="opt-lineheight"
                          type="range"
                          min={1.3}
                          max={2.2}
                          step={0.05}
                          value={draft.editorSettings.editorLineHeight}
                          onChange={(e) =>
                            updateEditor({ editorLineHeight: Number(e.target.value) })
                          }
                          className="flex-1 accent-[var(--accent-ink)] cursor-pointer"
                        />
                        <span className="font-code text-xs w-12 text-right tabular-nums">
                          {draft.editorSettings.editorLineHeight.toFixed(2)}
                        </span>
                      </div>
                    </FieldRow>

                    <FieldRow label="Largura máxima da folha (px)" htmlFor="opt-maxwidth">
                      <div className="flex items-center gap-2.5 w-full sm:w-72">
                        <input
                          id="opt-maxwidth"
                          type="range"
                          min={620}
                          max={960}
                          step={10}
                          value={draft.editorSettings.editorMaxWidthPx}
                          onChange={(e) =>
                            updateEditor({ editorMaxWidthPx: Number(e.target.value) })
                          }
                          className="flex-1 accent-[var(--accent-ink)] cursor-pointer"
                        />
                        <span className="font-code text-xs w-12 text-right tabular-nums">
                          {draft.editorSettings.editorMaxWidthPx}
                        </span>
                      </div>
                    </FieldRow>

                    <div
                      className="mt-2 p-3 rounded border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="text-[10.5px] text-[var(--text-subtle)] mb-1">
                        Amostra tipográfica da folha contínua
                      </div>
                      <p
                        style={{
                          fontFamily: resolveFontFamilyCss(draft.editorSettings.editorFontFamily),
                          fontSize: `${draft.editorSettings.editorFontSizePx}px`,
                          lineHeight: draft.editorSettings.editorLineHeight,
                        }}
                      >
                        A clareza da estrutura sustenta o rigor da argumentação académica.
                      </p>
                    </div>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Equações e Frações" />
                  <div className="space-y-2">
                    <FieldRow
                      label="Tamanho padrão do numerador e denominador"
                      htmlFor="opt-fraction-size"
                      hint="Define se novas equações usam frações compactas ou com o mesmo tamanho dos números soltos."
                    >
                      <select
                        id="opt-fraction-size"
                        value={draft.editorSettings.equationFractionSize}
                        onChange={(e) =>
                          updateEditor({
                            equationFractionSize: e.target.value as EquationFractionSize,
                          })
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="reduced">Tamanho reduzido (compacto)</option>
                        <option value="normal">Mesmo tamanho do número solto (1:1)</option>
                      </select>
                    </FieldRow>

                    <div
                      className="p-3 rounded border flex items-center justify-between gap-4"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <span className="text-[11px] text-[var(--text-subtle)]">
                        Pré-visualização comparativa (<code className="font-mono">2 + 1/3</code>):
                      </span>
                      <div
                        className="font-serif text-lg flex items-center gap-1.5 px-3 py-1 rounded border"
                        style={{
                          backgroundColor: 'var(--bg-paper)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-ink)',
                        }}
                      >
                        <span>2 +</span>
                        <span className="inline-flex flex-col items-center leading-tight">
                          <span
                            className={
                              draft.editorSettings.equationFractionSize === 'normal'
                                ? 'text-[1em] px-1'
                                : 'text-[0.74em] px-1'
                            }
                          >
                            1
                          </span>
                          <span className="w-full h-[1.5px] bg-current my-[1px]" aria-hidden="true" />
                          <span
                            className={
                              draft.editorSettings.equationFractionSize === 'normal'
                                ? 'text-[1em] px-1'
                                : 'text-[0.74em] px-1'
                            }
                          >
                            3
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Elementos Visíveis da Área de Trabalho" />
                  <div className="space-y-1.5">
                    <CheckRow
                      id="opt-numbered"
                      label="Numerar automaticamente secções e subtítulos"
                      hint="Exibe numeração hierárquica (1., 1.1.) na folha e na estrutura."
                      checked={draft.numberedSections}
                      onChange={(v) => updateDraft((p) => ({ ...p, numberedSections: v }))}
                    />
                    <CheckRow
                      id="opt-left-panel"
                      label="Mostrar painel esquerdo (Estrutura e Ficheiros)"
                      checked={draft.leftOpen}
                      onChange={(v) => updateDraft((p) => ({ ...p, leftOpen: v }))}
                    />
                    <CheckRow
                      id="opt-right-panel"
                      label="Mostrar painel direito (Assistente Inteligente de Redação)"
                      checked={draft.rightOpen}
                      onChange={(v) => updateDraft((p) => ({ ...p, rightOpen: v }))}
                    />
                    <CheckRow
                      id="opt-focus"
                      label="Ativar Modo Foco (destacar apenas a secção em edição)"
                      checked={draft.focusMode}
                      onChange={(v) => updateDraft((p) => ({ ...p, focusMode: v }))}
                    />
                    <CheckRow
                      id="opt-zen"
                      label="Ativar Modo Zen (ocultar barras e painéis laterais)"
                      checked={draft.zenMode}
                      onChange={(v) => updateDraft((p) => ({ ...p, zenMode: v }))}
                    />
                    <CheckRow
                      id="opt-status-metrics"
                      label="Mostrar contagem de palavras, caracteres e tempo de leitura na barra de estado"
                      checked={draft.editorSettings.showStatusMetrics}
                      onChange={(v) => updateEditor({ showStatusMetrics: v })}
                    />
                  </div>
                </section>
              </div>
            )}

            {/* 3. REVISÃO */}
            {activeCategory === 'revisao' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title="Correção Ortográfica e Acordo" />
                  <div className="space-y-1.5">
                    <CheckRow
                      id="opt-spellcheck"
                      label="Verificar ortografia durante a digitação (corretor do navegador)"
                      hint="Ativa ou desativa os sublinhados nativos do navegador na folha de edição."
                      checked={draft.editorSettings.spellcheckEnabled}
                      onChange={(v) => updateEditor({ spellcheckEnabled: v })}
                    />
                    <CheckRow
                      id="opt-ortho-check"
                      label="Auditar consistência do Acordo Ortográfico selecionado (AO90 / Pré-AO90)"
                      hint="Deteta misturas de grafia (ex.: ação vs acção) no painel de revisão."
                      checked={draft.editorSettings.orthographyCheckEnabled}
                      onChange={(v) => updateEditor({ orthographyCheckEnabled: v })}
                    />
                  </div>
                </section>

                <section>
                  <SectionHeading title="Assistente Inteligente e Estilo" />
                  <div className="space-y-2">
                    <CheckRow
                      id="opt-live-analysis"
                      label="Analisar estrutura, coesão e normas redacionais em tempo real"
                      hint="Executa a verificação de Cap. VII, Cap. XIV, pessoa do discurso e repetições."
                      checked={draft.editorSettings.liveAnalysisEnabled}
                      onChange={(v) => updateEditor({ liveAnalysisEnabled: v })}
                    />
                    <CheckRow
                      id="opt-inline-highlights"
                      label="Assinalar trechos com alertas diretamente no texto do editor"
                      hint="Mostra sublinhados subtis sobre termos repetidos ou desvios detetados."
                      checked={draft.editorSettings.inlineIssueHighlights}
                      onChange={(v) => updateEditor({ inlineIssueHighlights: v })}
                    />

                    <FieldRow
                      label="Esquema retórico orientador ao vivo"
                      htmlFor="opt-style"
                      hint="Define o modelo argumentativo que guia o painel Ao Vivo."
                    >
                      <select
                        id="opt-style"
                        value={draft.activeStyleId}
                        onChange={(e) => {
                          const val = e.target.value as WritingStyleId;
                          updateDraft((p) => ({
                            ...p,
                            activeStyleId: val,
                            editorSettings: { ...p.editorSettings, defaultStyleId: val },
                          }));
                        }}
                        className={selectCls}
                        style={controlStyle}
                      >
                        {DISSERTATION_SCHEMES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.number} · {s.title}
                          </option>
                        ))}
                        <option value="informativo">Artigo Informativo / Editorial</option>
                      </select>
                    </FieldRow>
                  </div>
                </section>
              </div>
            )}

            {/* 4. GUARDAR */}
            {activeCategory === 'guardar' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title="Gravação Automática de Rascunhos e Versões" />
                  <div className="space-y-2">
                    <CheckRow
                      id="opt-autosave"
                      label="Guardar informações de recuperação automática localmente"
                      hint="Mantém um rascunho de segurança no navegador enquanto escreve."
                      checked={draft.editorSettings.autosaveEnabled}
                      onChange={(v) => updateEditor({ autosaveEnabled: v })}
                    />

                    <FieldRow
                      label="Intervalo de gravação automática (segundos)"
                      htmlFor="opt-autosave-sec"
                    >
                      <select
                        id="opt-autosave-sec"
                        disabled={!draft.editorSettings.autosaveEnabled}
                        value={draft.editorSettings.autosaveIntervalSec}
                        onChange={(e) =>
                          updateEditor({ autosaveIntervalSec: Number(e.target.value) })
                        }
                        className={`${selectCls} disabled:opacity-45`}
                        style={controlStyle}
                      >
                        <option value={1}>1 segundo (Imediato)</option>
                        <option value={2}>2 segundos (Padrão)</option>
                        <option value={5}>5 segundos</option>
                        <option value={10}>10 segundos</option>
                        <option value={30}>30 segundos</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label="Limite de versões no Histórico"
                      htmlFor="opt-history-limit"
                    >
                      <select
                        id="opt-history-limit"
                        value={draft.editorSettings.maxVersionHistory}
                        onChange={(e) =>
                          updateEditor({ maxVersionHistory: Number(e.target.value) })
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value={10}>Últimas 10 versões</option>
                        <option value={20}>Últimas 20 versões</option>
                        <option value={30}>Últimas 30 versões</option>
                        <option value={50}>Últimas 50 versões</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label="Formato padrão de exportação Markdown"
                      htmlFor="opt-output-format"
                    >
                      <select
                        id="opt-output-format"
                        value={draft.editorSettings.defaultOutputFormat}
                        onChange={(e) =>
                          updateEditor({ defaultOutputFormat: e.target.value as OutputFormat })
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="free">Artigo Livre (.md limpo)</option>
                        <option value="jekyll">Jekyll Front Matter (YYYY-MM-DD-slug.md)</option>
                      </select>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Pasta Central de Documentos" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-xs font-medium text-[var(--text-ink)]">
                        {hasCentralFolder
                          ? 'Pasta local conectada via File System Access'
                          : 'Armazenamento local do navegador (IndexedDB)'}
                      </div>
                      <div className="text-[11px] text-[var(--text-subtle)] mt-0.5">
                        {fsSupported
                          ? 'Pode vincular uma pasta do seu computador para guardar diretamente os ficheiros .md.'
                          : 'O seu navegador atual utiliza armazenamento local seguro em IndexedDB.'}
                      </div>
                    </div>
                    {fsSupported && (
                      <button
                        type="button"
                        onClick={onOpenFolder}
                        className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={controlStyle}
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        <span>Escolher pasta central…</span>
                      </button>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* 5. ACADÉMICO & NORMAS */}
            {activeCategory === 'academico' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title="Norma Institucional, Citações e Metodologia" />
                  <div className="space-y-2">
                    <FieldRow
                      label="Perfil institucional e formatação de página"
                      htmlFor="opt-profile"
                    >
                      <select
                        id="opt-profile"
                        value={draft.profileId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          const prof = allProfiles.find((x) => x.id === nextId);
                          updateDraft((p) => ({
                            ...p,
                            profileId: nextId,
                            citationStyle: prof ? prof.defaultCitationStyle : p.citationStyle,
                          }));
                        }}
                        className={selectCls}
                        style={controlStyle}
                      >
                        {allProfiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </FieldRow>

                    <FieldRow label="Norma de citação e referências" htmlFor="opt-citation">
                      <select
                        id="opt-citation"
                        value={draft.citationStyle}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            citationStyle: e.target.value as CitationStyleId,
                          }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        {CITATION_STYLE_DEFS.map((s: { id: string; name: string }) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </FieldRow>

                    <FieldRow label="Variante APA (Capa e Cabeçalho)" htmlFor="opt-apa-variant">
                      <select
                        id="opt-apa-variant"
                        value={draft.apaPaperVariant}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            apaPaperVariant: e.target.value as 'student' | 'professional',
                          }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="student">Estudante (Sem running head obrigatório)</option>
                        <option value="professional">Profissional (Com running head e nota)</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label="Tamanho de papel nos perfis APA (A4 vs Letter)"
                      htmlFor="opt-apa-paper"
                      hint="O manual APA (EUA) usa US Letter; em Portugal e Brasil recomenda-se A4 para impressão e depósito."
                    >
                      <select
                        id="opt-apa-paper"
                        value={draft.apaPaperSizeOverride}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            apaPaperSizeOverride: e.target.value as 'A4' | 'Letter',
                          }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="A4">A4 (21,0 × 29,7 cm — Europa / Brasil)</option>
                        <option value="Letter">US Letter (21,59 × 27,94 cm — Padrão EUA APA)</option>
                      </select>
                    </FieldRow>

                    <FieldRow label="Desenho metodológico padrão" htmlFor="opt-methodology">
                      <select
                        id="opt-methodology"
                        value={draft.methodology}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            methodology: e.target.value as MethodologyId,
                          }))
                        }
                        className={selectCls}
                        style={controlStyle}
                      >
                        {DEFAULT_METHODOLOGIES.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.reportingGuidelineName})
                          </option>
                        ))}
                      </select>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Personalização Avançada de Capa e Margens" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Para configurar margens em cm, insígnias da capa, paginação romana/árabe ou criar perfis personalizados do zero, abra o gestor completo de Capa & Perfil.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onApply(draft, true);
                        onOpenProfileModal();
                      }}
                      className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                      style={controlStyle}
                    >
                      Abrir Capa & Perfil…
                    </button>
                  </div>
                </section>
              </div>
            )}

            {/* 6. AVANÇADO */}
            {activeCategory === 'avancado' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title="Área de Trabalho e Manutenção" />
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
                      <div>
                        <div className="text-xs font-medium text-[var(--text-ink)]">
                          Repor largura dos painéis laterais
                        </div>
                        <div className="text-[11px] text-[var(--text-subtle)]">
                          Restaura os painéis Estrutura (276px) e Assistente (360px) após redimensionamentos manuais.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onResetPanelWidths();
                          setInlineMsg('Largura dos painéis reposta para 276px / 360px.');
                        }}
                        className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={controlStyle}
                      >
                        Repor painéis
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
                      <div>
                        <div className="text-xs font-medium text-[var(--text-ink)]">
                          Limpar rascunho de recuperação automática
                        </div>
                        <div className="text-[11px] text-[var(--text-subtle)]">
                          Remove a cópia temporária de recuperação guardada no armazenamento local.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClearAutosaveDraft();
                          setInlineMsg('Rascunho automático temporário removido.');
                        }}
                        className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={controlStyle}
                      >
                        Limpar rascunho
                      </button>
                    </div>
                  </div>
                </section>

                <section>
                  <SectionHeading title="Reposição Global de Configurações" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-xs font-medium text-[var(--text-ink)]">
                        Restaurar todas as opções de fábrica do Scriptorium
                      </div>
                      <div className="text-[11px] text-[var(--text-subtle)]">
                        Repõe tema, zoom, tipografia, revisão e preferências de gravação sem apagar os seus documentos.
                      </div>
                    </div>

                    {!confirmResetAll ? (
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(true)}
                        className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={{
                          borderColor: 'var(--danger-ink)',
                          color: 'var(--danger-ink)',
                        }}
                      >
                        Repor tudo…
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmResetAll(false)}
                          className="px-2.5 py-1.5 rounded border text-xs cursor-pointer"
                          style={controlStyle}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onFactoryReset();
                            setConfirmResetAll(false);
                            setInlineMsg('Todas as configurações foram restauradas para os valores de fábrica.');
                          }}
                          className="px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--danger-ink)',
                            color: '#FFFFFF',
                          }}
                        >
                          Confirmar reposição
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {inlineMsg && (
              <div
                role="status"
                className="px-3 py-2 rounded border text-xs flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{inlineMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Word-style Bottom Action Bar: Reset Section / Aplicar / Cancelar / OK */}
        <div
          className="shrink-0 px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            {activeCategory !== 'avancado' && (
              <button
                type="button"
                onClick={handleResetCurrentSection}
                className="px-2.5 py-1.5 rounded border text-xs flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={controlStyle}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Repor secção</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onApply(draft, false);
                setDirtyLocal(false);
                setInlineMsg('Configurações aplicadas.');
              }}
              disabled={!dirtyLocal}
              className="px-3.5 py-1.5 rounded border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-45"
              style={controlStyle}
            >
              Aplicar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)]"
              style={controlStyle}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onApply(draft, true)}
              className="px-4 py-1.5 rounded text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-ink)',
                color: '#FFFFFF',
              }}
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
