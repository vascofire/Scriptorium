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
  Sparkles,
  SpellCheck2,
  Wrench,
  X,
} from 'lucide-react';
import { AiProvidersSettingsSection } from './AiProvidersSettingsSection';
import {
  DEFAULT_METHODOLOGIES,
  DEFAULT_WORK_MODES,
} from '../data/academicCatalog';
import { DISSERTATION_SCHEMES } from '../data/editorialData';
import type {
  CitationStyleId,
  CitationStylePreset,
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
import { getAllCitationStylePresets } from '../utils/citations';
import { clampZoom, DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM } from '../utils/editorZoom';
import { useUiLocale } from '../contexts/UiLocaleContext';
import { getLocalizedMethodology, getLocalizedWorkMode, pickLocale } from '../utils/i18n';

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
  allCitationStyles?: CitationStylePreset[];
  hasCentralFolder: boolean;
  fsSupported: boolean;
  onClose: () => void;
  onApply: (next: UnifiedSettingsSnapshot, closeAfter: boolean) => void;
  onOpenFolder: () => void;
  onOpenProfileModal: () => void;
  onOpenCitationRulesModal?: () => void;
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
  ia: <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />,
  avancado: <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />,
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialSnapshot,
  allProfiles,
  allCitationStyles,
  hasCentralFolder,
  fsSupported,
  onClose,
  onApply,
  onOpenFolder,
  onOpenProfileModal,
  onOpenCitationRulesModal,
  onResetPanelWidths,
  onClearAutosaveDraft,
  onFactoryReset,
}) => {
  const { uiLocale } = useUiLocale();
  const [activeCategory, setActiveCategory] = useState<SettingsCategoryId>('geral');
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<UnifiedSettingsSnapshot>(initialSnapshot);
  const [dirtyLocal, setDirtyLocal] = useState(false);
  const [inlineMsg, setInlineMsg] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const effectiveLocale = open ? draft.uiLocale : uiLocale;
  const pick = <T,>(pt: T, en: T): T => pickLocale(effectiveLocale, pt, en);

  useEffect(() => {
    if (open) {
      setDraft(initialSnapshot);
      setDirtyLocal(false);
      setInlineMsg(null);
      setConfirmResetAll(false);
    }
  }, [open, initialSnapshot]);

  const filteredCategories = useMemo(
    () => filterSettingsCategories(searchQuery, effectiveLocale),
    [searchQuery, effectiveLocale]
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
    setInlineMsg(
      pick(
        'Predefinições da secção repostas no rascunho. Clique em OK para guardar.',
        'Section defaults restored in draft. Click OK to save.'
      )
    );
  };

  const activeCategoryMeta =
    filteredCategories.find((c) => c.id === activeCategory) || filteredCategories[0];

  const selectCls =
    'w-full sm:w-72 px-3 py-1.5 rounded border text-sm cursor-pointer focus:outline-none';
  const inputCls = 'w-full sm:w-72 px-3 py-1.5 rounded border text-sm focus:outline-none';
  const controlStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  const SectionHeading: React.FC<{ title: string }> = ({ title }) => (
    <div
      className="pb-1.5 mb-3 border-b text-sm font-semibold tracking-wide text-[var(--accent-ink)]"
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
        <span className="block text-sm font-medium text-[var(--text-ink)] group-hover:text-[var(--accent-ink)] transition-colors">
          {label}
        </span>
        {hint && (
          <span className="block text-[14px] text-[var(--text-subtle)] mt-0.5 leading-snug">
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
        <label htmlFor={htmlFor} className="block text-sm font-medium text-[var(--text-ink)]">
          {label}
        </label>
        {hint && (
          <span className="block text-[14px] text-[var(--text-subtle)] leading-snug">{hint}</span>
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
      aria-label={pick('Opções do Scriptorium', 'Scriptorium Settings')}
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
              {pick('Opções do Scriptorium', 'Scriptorium Settings')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar Opções do Scriptorium', 'Close Scriptorium Settings')}
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-Pane Word Options Layout */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Word-style Category Sidebar */}
          <aside
            aria-label={pick('Categorias de configurações', 'Settings categories')}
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
                {pick('Procurar nas configurações', 'Search settings')}
              </label>
              <input
                id="settingsSearchInput"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={pick('Procurar opção…', 'Search setting…')}
                className="w-full pl-8 pr-2.5 py-1.5 rounded border text-sm"
                style={controlStyle}
              />
            </div>

            <nav
              role="tablist"
              aria-label={pick('Secções de opções', 'Settings sections')}
              aria-orientation="vertical"
              className="flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto"
            >
              {filteredCategories.length === 0 ? (
                <div className="px-2.5 py-3 text-sm text-[var(--text-subtle)]">
                  {pick(
                    `Nenhuma categoria corresponde a “${searchQuery}”.`,
                    `No category matches “${searchQuery}”.`
                  )}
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
                      className={`px-3 py-2 rounded text-left text-sm font-medium flex items-center gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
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
                  <p className="text-sm text-[var(--text-muted)] mt-0.5">
                    {activeCategoryMeta.subtitle}
                  </p>
                </div>
              </div>
            )}

            {/* 1. GERAL */}
            {activeCategory === 'geral' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title={pick('Interface e Aparência', 'Interface & Appearance')} />
                  <div className="space-y-2">
                    <FieldRow
                      label={pick('Idioma da interface', 'Interface Language')}
                      htmlFor="opt-ui-locale"
                      hint={pick('Altera os menus principais e botões de ação.', 'Switches menus, toolbars, panels, and dialog labels.')}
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
                        <option value="pt">{pick('Português (pt-PT)', 'Portuguese (pt-PT)')}</option>
                        <option value="en">English (en)</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label={pick('Esquema de cores (Tema)', 'Color Theme')}
                      htmlFor="opt-theme"
                      hint={pick('Cinza Suave reduz o brilho em sessões prolongadas.', 'Soft Gray reduces glare during long writing sessions.')}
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
                        <option value="light">{pick('Claro (Papel clássico)', 'Light (Classic Paper)')}</option>
                        <option value="soft-gray">{pick('Cinza Suave (Anti-reflexo)', 'Soft Gray (Anti-glare)')}</option>
                        <option value="dark">{pick('Escuro (Noturno)', 'Dark (Night)')}</option>
                        <option value="high-contrast">{pick('Alto Contraste (Acessibilidade AAA)', 'High Contrast (AAA Accessibility)')}</option>
                        <option value="auto">{pick('Automático (Seguir sistema)', 'Auto (Follow system)')}</option>
                      </select>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title={pick('Escrita, Língua e Modo de Trabalho', 'Writing, Language & Work Mode')} />
                  <div className="space-y-2">
                    <FieldRow label={pick('Variante linguística', 'Manuscript Language Variant')} htmlFor="opt-lang">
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
                        <option value="pt-PT">{pick('Português Europeu (pt-PT)', 'European Portuguese (pt-PT)')}</option>
                        <option value="pt-BR">{pick('Português do Brasil (pt-BR)', 'Brazilian Portuguese (pt-BR)')}</option>
                        <option value="en">{pick('Inglês Académico (en)', 'Academic English (en)')}</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label={pick('Acordo Ortográfico (pt-PT)', 'Portuguese Orthography (pt-PT)')}
                      htmlFor="opt-orthography"
                      hint={pick('Orientação do corretor e verificação de consistência.', 'Guides spelling and consistency checks for Portuguese drafts.')}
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
                        <option value="ao90">{pick('AO90 (ex.: ação, ótimo, projeto)', 'AO90 (e.g., ação, ótimo, projeto)')}</option>
                        <option value="pre-ao90">{pick('Pré-AO90 (ex.: acção, óptimo, projecto)', 'Pre-AO90 (e.g., acção, óptimo, projecto)')}</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label={pick('Modo do documento', 'Document Work Mode')}
                      hint={pick('Escolhido ao criar o ficheiro; fixo durante a edição.', 'Selected on file creation; fixed during editing.')}
                    >
                      <div
                        id="opt-workmode"
                        className="w-full sm:w-72 px-3 py-1.5 rounded border text-sm flex items-center gap-2 text-[var(--text-muted)]"
                        style={controlStyle}
                      >
                        <Lock className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                        <span className="truncate font-medium text-[var(--text-ink)]">
                          {(() => {
                            const wm = DEFAULT_WORK_MODES.find((m) => m.id === draft.workMode);
                            return wm
                              ? getLocalizedWorkMode(effectiveLocale, wm.id, wm).name
                              : draft.workMode;
                          })()}
                        </span>
                      </div>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading
                    title={pick(
                      'Dados deste Documento (variam de ficheiro para ficheiro)',
                      'Current Document Identity (per document)'
                    )}
                  />
                  <p className="text-[13.5px] text-[var(--text-muted)] mb-2.5 leading-snug">
                    {pick(
                      'Estes campos pertencem apenas ao documento aberto. Em novos ficheiros são pedidos diretamente na janela Novo Documento.',
                      'These fields belong to the active document only. New files prompt for them directly in New Document.'
                    )}
                  </p>
                  <div className="space-y-2">
                    <FieldRow label={pick('Autor(a) deste documento', 'Author of this document')} htmlFor="opt-author">
                      <input
                        id="opt-author"
                        type="text"
                        value={draft.defaultAuthor}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, defaultAuthor: e.target.value }))
                        }
                        placeholder={pick('Ex.: Maria Silva', 'E.g., Maria Silva')}
                        className={inputCls}
                        style={controlStyle}
                      />
                    </FieldRow>
                    <FieldRow label={pick('Instituição deste documento', 'Institution of this document')} htmlFor="opt-inst">
                      <input
                        id="opt-inst"
                        type="text"
                        value={draft.defaultInstitution}
                        onChange={(e) =>
                          updateDraft((p) => ({ ...p, defaultInstitution: e.target.value }))
                        }
                        placeholder={pick('Ex.: Universidade de Lisboa', 'E.g., University of Lisbon')}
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
                  <SectionHeading title={pick('Vista do Documento e Zoom', 'Document View & Zoom')} />
                  <div className="space-y-2">
                    <FieldRow label={pick('Vista de exibição', 'Display View')} htmlFor="opt-view">
                      <select
                        id="opt-view"
                        value={currentDisplayKey}
                        onChange={(e) => setDisplayKey(e.target.value)}
                        className={selectCls}
                        style={controlStyle}
                      >
                        <option value="editor">{pick('Folha de Edição (Escrita contínua)', 'Editor Sheet (Continuous writing)')}</option>
                        <option value="split">{pick('Vista Dividida (Folha + Pré-visualização)', 'Split View (Editor + Preview)')}</option>
                        <option value="paged">{pick('Vista Paginada (Capa, margens e páginas)', 'Paged Preview (Cover, margins & pages)')}</option>
                        <option value="markdown">{pick('Código Markdown & YAML', 'Markdown & YAML Source')}</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label={pick('Nível de zoom da folha', 'Page Zoom Level')}
                      htmlFor="opt-zoom"
                      hint={pick('Também ajustável na barra de estado ou Ctrl+/Ctrl-.', 'Also adjustable from the status bar or Ctrl+/Ctrl-.')}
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
                        <span className="font-code text-sm font-medium w-12 text-right tabular-nums">
                          {draft.zoom}%
                        </span>
                      </div>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading
                    title={pick(
                      'Tipografia de Ecrã da Folha de Edição (não altera o trabalho exportado)',
                      'Editor On-Screen Typography (does not affect exported DOCX/PDF)'
                    )}
                  />
                  <div
                    className="mb-3 px-3 py-2 rounded border text-[13.5px] leading-snug"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    {pick(
                      'Estes valores afetam apenas o conforto visual durante a escrita. Para configurar a fonte, margens e espaçamentos do trabalho exportado (DOCX / PDF / Vista Paginada), abra Capa & Perfil.',
                      'These settings only control reading comfort while typing. To configure fonts, margins, and spacing for exported files (DOCX / PDF / Paged Preview), open Cover & Profile.'
                    )}
                  </div>
                  <div className="space-y-2">
                    <FieldRow label={pick('Tipo de letra na edição', 'Editor Font Family')} htmlFor="opt-font">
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

                    <FieldRow label={pick('Tamanho da letra (px)', 'Font Size (px)')} htmlFor="opt-fontsize">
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
                        <span className="font-code text-sm w-12 text-right tabular-nums">
                          {draft.editorSettings.editorFontSizePx}px
                        </span>
                      </div>
                    </FieldRow>

                    <FieldRow label={pick('Espaçamento entre linhas', 'Line Height')} htmlFor="opt-lineheight">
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
                        <span className="font-code text-sm w-12 text-right tabular-nums">
                          {draft.editorSettings.editorLineHeight.toFixed(2)}
                        </span>
                      </div>
                    </FieldRow>

                    <FieldRow label={pick('Largura máxima da folha (px)', 'Max Sheet Width (px)')} htmlFor="opt-maxwidth">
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
                        <span className="font-code text-sm w-12 text-right tabular-nums">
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
                      <div className="text-[13.5px] text-[var(--text-subtle)] mb-1">
                        {pick('Amostra tipográfica da folha contínua', 'Continuous sheet typography preview')}
                      </div>
                      <p
                        style={{
                          fontFamily: resolveFontFamilyCss(draft.editorSettings.editorFontFamily),
                          fontSize: `${draft.editorSettings.editorFontSizePx}px`,
                          lineHeight: draft.editorSettings.editorLineHeight,
                        }}
                      >
                        {pick(
                          'A clareza da estrutura sustenta o rigor da argumentação académica.',
                          'Structural clarity underpins the rigor of scholarly argumentation.'
                        )}
                      </p>
                    </div>
                  </div>
                </section>

                <section>
                  <SectionHeading title={pick('Equações e Frações', 'Equations & Fractions')} />
                  <div className="space-y-2">
                    <FieldRow
                      label={pick('Tamanho padrão do numerador e denominador', 'Default Numerator & Denominator Size')}
                      htmlFor="opt-fraction-size"
                      hint={pick(
                        'Define se novas equações usam frações compactas ou com o mesmo tamanho dos números soltos.',
                        'Controls whether new equations render compact fractions or match inline digit size (1:1).'
                      )}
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
                        <option value="reduced">{pick('Tamanho reduzido (compacto)', 'Reduced size (compact)')}</option>
                        <option value="normal">{pick('Mesmo tamanho do número solto (1:1)', 'Full digit size (1:1)')}</option>
                      </select>
                    </FieldRow>

                    <div
                      className="p-3 rounded border flex items-center justify-between gap-4"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <span className="text-[14px] text-[var(--text-subtle)]">
                        {pick('Pré-visualização comparativa', 'Comparative preview')} (<code className="font-mono">2 + 1/3</code>):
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
                  <SectionHeading title={pick('Elementos Visíveis da Área de Trabalho', 'Visible Workspace Elements')} />
                  <div className="space-y-1.5">
                    <CheckRow
                      id="opt-numbered"
                      label={pick('Numerar automaticamente secções e subtítulos', 'Auto-number sections and subheadings')}
                      hint={pick('Exibe numeração hierárquica (1., 1.1.) na folha e na estrutura.', 'Displays hierarchical numbering (1., 1.1.) in the sheet and outline.')}
                      checked={draft.numberedSections}
                      onChange={(v) => updateDraft((p) => ({ ...p, numberedSections: v }))}
                    />
                    <CheckRow
                      id="opt-left-panel"
                      label={pick('Mostrar painel esquerdo (Estrutura e Ficheiros)', 'Show left panel (Outline & Files)')}
                      checked={draft.leftOpen}
                      onChange={(v) => updateDraft((p) => ({ ...p, leftOpen: v }))}
                    />
                    <CheckRow
                      id="opt-right-panel"
                      label={pick('Mostrar painel direito (Assistente Inteligente de Redação)', 'Show right panel (Writing Assistant)')}
                      checked={draft.rightOpen}
                      onChange={(v) => updateDraft((p) => ({ ...p, rightOpen: v }))}
                    />
                    <CheckRow
                      id="opt-focus"
                      label={pick('Ativar Modo Foco (destacar apenas a secção em edição)', 'Enable Focus Mode (highlight only active section)')}
                      checked={draft.focusMode}
                      onChange={(v) => updateDraft((p) => ({ ...p, focusMode: v }))}
                    />
                    <CheckRow
                      id="opt-zen"
                      label={pick('Ativar Modo Zen (ocultar barras e painéis laterais)', 'Enable Zen Mode (hide toolbars and side panels)')}
                      checked={draft.zenMode}
                      onChange={(v) => updateDraft((p) => ({ ...p, zenMode: v }))}
                    />
                    <CheckRow
                      id="opt-status-metrics"
                      label={pick(
                        'Mostrar contagem de palavras, caracteres e tempo de leitura na barra de estado',
                        'Show word count, characters, and reading time in the status bar'
                      )}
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
                  <SectionHeading title={pick('Correção Ortográfica e Acordo', 'Spellchecking & Orthography')} />
                  <div className="space-y-1.5">
                    <CheckRow
                      id="opt-spellcheck"
                      label={pick('Verificar ortografia durante a digitação (corretor do navegador)', 'Check spelling while typing (browser spellchecker)')}
                      hint={pick('Ativa ou desativa os sublinhados nativos do navegador na folha de edição.', 'Toggles native browser spelling underlines in the editing sheet.')}
                      checked={draft.editorSettings.spellcheckEnabled}
                      onChange={(v) => updateEditor({ spellcheckEnabled: v })}
                    />
                    <CheckRow
                      id="opt-ortho-check"
                      label={pick(
                        'Auditar consistência do Acordo Ortográfico selecionado (AO90 / Pré-AO90)',
                        'Audit Portuguese orthography consistency (AO90 / Pre-AO90)'
                      )}
                      hint={pick('Deteta misturas de grafia (ex.: ação vs acção) no painel de revisão.', 'Detects mixed spelling conventions (e.g., ação vs acção) in diagnostics.')}
                      checked={draft.editorSettings.orthographyCheckEnabled}
                      onChange={(v) => updateEditor({ orthographyCheckEnabled: v })}
                    />
                  </div>
                </section>

                <section>
                  <SectionHeading title={pick('Assistente Inteligente e Estilo', 'Writing Assistant & Style')} />
                  <div className="space-y-2">
                    <CheckRow
                      id="opt-live-analysis"
                      label={pick('Analisar estrutura, coesão e normas redacionais em tempo real', 'Analyze structure, cohesion, and style guidelines in real time')}
                      hint={pick('Executa a verificação de Cap. VII, Cap. XIV, pessoa do discurso e repetições.', 'Runs structural, discourse register, and repetition checks continuously.')}
                      checked={draft.editorSettings.liveAnalysisEnabled}
                      onChange={(v) => updateEditor({ liveAnalysisEnabled: v })}
                    />
                    <CheckRow
                      id="opt-inline-highlights"
                      label={pick('Assinalar trechos com alertas diretamente no texto do editor', 'Highlight flagged passages inline in the editor')}
                      hint={pick('Mostra sublinhados subtis sobre termos repetidos ou desvios detetados.', 'Displays subtle underlines over repeated words or detected style issues.')}
                      checked={draft.editorSettings.inlineIssueHighlights}
                      onChange={(v) => updateEditor({ inlineIssueHighlights: v })}
                    />

                    <FieldRow
                      label={pick('Esquema retórico deste documento', 'Rhetorical Scheme (this document)')}
                      htmlFor="opt-style"
                      hint={pick(
                        'Escolhido na criação do ficheiro e livremente variável no painel Ao Vivo → Ajuste retórico & estilo.',
                        'Selected at document creation and freely switchable anytime in Live Coach → Rhetorical Scheme.'
                      )}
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
                        <option value="informativo">{pick('Artigo Informativo / Editorial', 'Informative / Editorial Article')}</option>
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
                  <SectionHeading title={pick('Gravação Automática de Rascunhos e Versões', 'Auto-Save Drafts & Version History')} />
                  <div className="space-y-2">
                    <CheckRow
                      id="opt-autosave"
                      label={pick('Guardar informações de recuperação automática localmente', 'Save automatic recovery drafts locally')}
                      hint={pick('Mantém um rascunho de segurança no navegador enquanto escreve.', 'Keeps a safety draft in your browser storage as you write.')}
                      checked={draft.editorSettings.autosaveEnabled}
                      onChange={(v) => updateEditor({ autosaveEnabled: v })}
                    />

                    <FieldRow
                      label={pick('Intervalo de gravação automática (segundos)', 'Auto-save Interval (seconds)')}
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
                        <option value={1}>{pick('1 segundo (Imediato)', '1 second (Immediate)')}</option>
                        <option value={2}>{pick('2 segundos (Padrão)', '2 seconds (Default)')}</option>
                        <option value={5}>{pick('5 segundos', '5 seconds')}</option>
                        <option value={10}>{pick('10 segundos', '10 seconds')}</option>
                        <option value={30}>{pick('30 segundos', '30 seconds')}</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label={pick('Limite de versões no Histórico', 'Version History Limit')}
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
                        <option value={10}>{pick('Últimas 10 versões', 'Last 10 versions')}</option>
                        <option value={20}>{pick('Últimas 20 versões', 'Last 20 versions')}</option>
                        <option value={30}>{pick('Últimas 30 versões', 'Last 30 versions')}</option>
                        <option value={50}>{pick('Últimas 50 versões', 'Last 50 versions')}</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label={pick('Formato padrão de exportação Markdown', 'Default Markdown Export Format')}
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
                        <option value="free">{pick('Artigo Livre (.md limpo)', 'Clean Article (.md)')}</option>
                        <option value="jekyll">{pick('Jekyll Front Matter (YYYY-MM-DD-slug.md)', 'Jekyll Front Matter (YYYY-MM-DD-slug.md)')}</option>
                      </select>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title={pick('Pasta Central de Documentos', 'Central Documents Folder')} />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-sm font-medium text-[var(--text-ink)]">
                        {hasCentralFolder
                          ? pick('Pasta local conectada via File System Access', 'Local folder connected via File System Access')
                          : pick('Armazenamento local do navegador (IndexedDB)', 'Local browser storage (IndexedDB)')}
                      </div>
                      <div className="text-[14px] text-[var(--text-subtle)] mt-0.5">
                        {fsSupported
                          ? pick(
                              'Pode vincular uma pasta do seu computador para guardar diretamente os ficheiros .md.',
                              'You can link a folder on your computer to save .md files directly.'
                            )
                          : pick(
                              'O seu navegador atual utiliza armazenamento local seguro em IndexedDB.',
                              'Your current browser uses local IndexedDB storage.'
                            )}
                      </div>
                    </div>
                    {fsSupported && (
                      <button
                        type="button"
                        onClick={onOpenFolder}
                        className="px-3 py-1.5 rounded border text-sm font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={controlStyle}
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        <span>{pick('Escolher pasta central…', 'Choose central folder…')}</span>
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
                  <SectionHeading
                    title={pick(
                      'Perfil Institucional deste Documento, Citações e Metodologia',
                      'Active Document Institutional Profile, Citations & Methodology'
                    )}
                  />
                  <div className="space-y-2">
                    <FieldRow
                      label={pick('Perfil institucional e formatação de página', 'Institutional Profile & Page Layout')}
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
                            numberedSections: prof
                              ? prof.headings.numberedSections
                              : p.numberedSections,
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

                    <FieldRow label={pick('Norma de citação e referências', 'Citation & Reference Standard')} htmlFor="opt-citation">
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
                        {(allCitationStyles ?? getAllCitationStylePresets()).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </FieldRow>

                    <FieldRow label={pick('Variante APA (Capa e Cabeçalho)', 'APA Variant (Cover & Header)')} htmlFor="opt-apa-variant">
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
                        <option value="student">{pick('Estudante (Sem running head obrigatório)', 'Student (No required running head)')}</option>
                        <option value="professional">{pick('Profissional (Com running head e nota)', 'Professional (With running head & author note)')}</option>
                      </select>
                    </FieldRow>

                    <FieldRow
                      label={pick('Tamanho de papel nos perfis APA (A4 vs Letter)', 'APA Profile Paper Size (A4 vs Letter)')}
                      htmlFor="opt-apa-paper"
                      hint={pick(
                        'O manual APA (EUA) usa US Letter; em Portugal e Brasil recomenda-se A4 para impressão e depósito.',
                        'US APA uses US Letter; European and Brazilian universities usually require A4.'
                      )}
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
                        <option value="A4">{pick('A4 (21,0 × 29,7 cm — Europa / Brasil)', 'A4 (21.0 × 29.7 cm — Europe / Brazil)')}</option>
                        <option value="Letter">{pick('US Letter (21,59 × 27,94 cm — Padrão EUA APA)', 'US Letter (21.59 × 27.94 cm — US APA)')}</option>
                      </select>
                    </FieldRow>

                    <FieldRow label={pick('Desenho metodológico padrão', 'Default Research Methodology')} htmlFor="opt-methodology">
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
                        {DEFAULT_METHODOLOGIES.map((m) => {
                          const loc = getLocalizedMethodology(effectiveLocale, m.id, m);
                          return (
                            <option key={m.id} value={m.id}>
                              {loc.name} ({m.reportingGuidelineName})
                            </option>
                          );
                        })}
                      </select>
                    </FieldRow>
                  </div>
                </section>

                <section>
                  <SectionHeading title={pick('Personalização Avançada de Capa e Margens', 'Advanced Cover & Margin Customization')} />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                      {pick(
                        'Para configurar margens em cm, insígnias da capa, paginação romana/árabe ou criar perfis personalizados do zero, abra o gestor completo de Capa & Perfil.',
                        'To configure margins in cm, cover insignia, Roman/Arabic front-matter numbering, or create custom profiles, open the Cover & Profile manager.'
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onApply(draft, true);
                          onOpenProfileModal();
                        }}
                        className="px-3 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={controlStyle}
                      >
                        {pick('Abrir Capa & Perfil…', 'Open Cover & Profile…')}
                      </button>
                      {onOpenCitationRulesModal && (
                        <button
                          type="button"
                          onClick={() => {
                            onApply(draft, true);
                            onOpenCitationRulesModal();
                          }}
                          className="px-3 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                          style={controlStyle}
                        >
                          {pick('Regras de Citação…', 'Citation Rules…')}
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* 6. AVANÇADO */}
            {activeCategory === 'avancado' && (
              <div className="space-y-6">
                <section>
                  <SectionHeading title={pick('Área de Trabalho e Manutenção', 'Workspace & Maintenance')} />
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
                      <div>
                        <div className="text-sm font-medium text-[var(--text-ink)]">
                          {pick('Repor largura dos painéis laterais', 'Reset side panel widths')}
                        </div>
                        <div className="text-[14px] text-[var(--text-subtle)]">
                          {pick(
                            'Restaura os painéis Estrutura (276px) e Assistente (360px) após redimensionamentos manuais.',
                            'Restores the Outline (276px) and Assistant (360px) panels after manual resizing.'
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onResetPanelWidths();
                          setInlineMsg(
                            pick(
                              'Largura dos painéis reposta para 276px / 360px.',
                              'Side panel widths reset to 276px / 360px.'
                            )
                          );
                        }}
                        className="px-3 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={controlStyle}
                      >
                        {pick('Repor painéis', 'Reset panels')}
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1">
                      <div>
                        <div className="text-sm font-medium text-[var(--text-ink)]">
                          {pick('Limpar rascunho de recuperação automática', 'Clear auto-recovery draft')}
                        </div>
                        <div className="text-[14px] text-[var(--text-subtle)]">
                          {pick(
                            'Remove a cópia temporária de recuperação guardada no armazenamento local.',
                            'Removes the temporary recovery snapshot saved in local storage.'
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClearAutosaveDraft();
                          setInlineMsg(
                            pick(
                              'Rascunho automático temporário removido.',
                              'Temporary auto-recovery draft cleared.'
                            )
                          );
                        }}
                        className="px-3 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={controlStyle}
                      >
                        {pick('Limpar rascunho', 'Clear draft')}
                      </button>
                    </div>
                  </div>
                </section>

                <section>
                  <SectionHeading title={pick('Reposição Global de Configurações', 'Global Settings Reset')} />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-sm font-medium text-[var(--text-ink)]">
                        {pick('Restaurar todas as opções de fábrica do Scriptorium', 'Restore all Scriptorium factory defaults')}
                      </div>
                      <div className="text-[14px] text-[var(--text-subtle)]">
                        {pick(
                          'Repõe tema, zoom, tipografia, revisão e preferências de gravação sem apagar os seus documentos.',
                          'Resets theme, zoom, typography, proofing, and save preferences without deleting your documents.'
                        )}
                      </div>
                    </div>

                    {!confirmResetAll ? (
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(true)}
                        className="px-3 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
                        style={{
                          borderColor: 'var(--danger-ink)',
                          color: 'var(--danger-ink)',
                        }}
                      >
                        {pick('Repor tudo…', 'Reset all…')}
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmResetAll(false)}
                          className="px-2.5 py-1.5 rounded border text-sm cursor-pointer"
                          style={controlStyle}
                        >
                          {pick('Cancelar', 'Cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onFactoryReset();
                            setConfirmResetAll(false);
                            setInlineMsg(
                              pick(
                                'Todas as configurações foram restauradas para os valores de fábrica.',
                                'All settings restored to factory defaults.'
                              )
                            );
                          }}
                          className="px-3 py-1.5 rounded text-sm font-semibold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--danger-ink)',
                            color: '#FFFFFF',
                          }}
                        >
                          {pick('Confirmar reposição', 'Confirm reset')}
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* 6. IA & PROVEDORES */}
            {activeCategory === 'ia' && (
              <AiProvidersSettingsSection
                effectiveLocale={effectiveLocale}
                onNotify={(msg) => setInlineMsg(msg)}
              />
            )}

            {inlineMsg && (
              <div
                role="status"
                className="px-3 py-2 rounded border text-sm flex items-center gap-2"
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
            {activeCategory !== 'avancado' && activeCategory !== 'ia' && (
              <button
                type="button"
                onClick={handleResetCurrentSection}
                className="px-2.5 py-1.5 rounded border text-sm flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={controlStyle}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pick('Repor secção', 'Reset section')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onApply(draft, false);
                setDirtyLocal(false);
                setInlineMsg(pick('Configurações aplicadas.', 'Settings applied.'));
              }}
              disabled={!dirtyLocal}
              className="px-3.5 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)] disabled:opacity-45"
              style={controlStyle}
            >
              {pick('Aplicar', 'Apply')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)]"
              style={controlStyle}
            >
              {pick('Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => onApply(draft, true)}
              className="px-4 py-1.5 rounded text-sm font-semibold cursor-pointer transition-opacity hover:opacity-90"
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
