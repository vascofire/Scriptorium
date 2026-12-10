import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Contrast,
  FileDown,
  Focus,
  Maximize2,
  Menu as MenuIcon,
  Minimize2,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  Save,
  Sun,
} from 'lucide-react';
import { ARTICLE_TEMPLATES } from '../data/editorialData';
import type { PreviewKind, ThemeMode, UiLocale, ViewMode } from '../types/editor';
import { t } from '../utils/i18n';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

export type MenuAction =
  | 'new'
  | `template:${string}`
  | 'open-folder'
  | 'import-md'
  | 'save'
  | 'export-docx'
  | 'profile-cover'
  | 'download-md'
  | 'print'
  | 'metadata'
  | 'history'
  | 'settings'
  | 'undo'
  | 'redo'
  | 'select-all'
  | 'find'
  | 'transform-case'
  | 'clear-format'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'superscript'
  | 'subscript'
  | 'highlight'
  | 'inline-code'
  | 'align-left'
  | 'align-center'
  | 'align-right'
  | 'align-justify'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'paragraph'
  | 'ul'
  | 'ol'
  | 'task'
  | 'indent'
  | 'outdent'
  | 'quote'
  | 'table'
  | 'code'
  | 'hr'
  | 'link'
  | 'insert-citation'
  | 'insert-footnote'
  | 'insert-equation'
  | 'insert-chart'
  | 'insert-cross-ref'
  | 'table-caption'
  | 'page-break'
  | 'view-editor'
  | 'view-preview'
  | 'view-split'
  | 'view-markdown'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'zoom-75'
  | 'zoom-125'
  | 'zoom-150'
  | 'toggle-left'
  | 'toggle-right'
  | 'toggle-assistant-window'
  | 'toggle-zen'
  | 'toggle-focus'
  | 'theme-light'
  | 'theme-soft-gray'
  | 'theme-dark'
  | 'theme-high-contrast'
  | 'theme-auto'
  | 'assistant-fases'
  | 'assistant-bussola'
  | 'assistant-expanded'
  | 'assistant-live'
  | 'assistant-argumentar'
  | 'assistant-citacoes'
  | 'assistant-brainstorm'
  | 'assistant-20q'
  | 'assistant-diag'
  | 'assistant-schemes'
  | 'assistant-connectors'
  | 'assistant-tips';

interface TopBarProps {
  view: ViewMode;
  previewKind: PreviewKind;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  zoom: number;
  uiLocale?: UiLocale;
  focusMode: boolean;
  onToggleFocus: () => void;
  zenMode: boolean;
  onToggleZen: () => void;
  leftOpen: boolean;
  onToggleLeft: () => void;
  rightOpen: boolean;
  onToggleRight: () => void;
  assistantExpanded?: boolean;
  onTogglePlanningStudio?: () => void;
  onMenuAction: (action: MenuAction) => void;
  dirty: boolean;
}

interface MenuEntry {
  label: string;
  shortcut?: string;
  action?: MenuAction;
  divider?: boolean;
  isTemplatesGroup?: boolean;
}

const MENUS: { id: string; label: string; items: MenuEntry[] }[] = [
  {
    id: 'arquivo',
    label: 'Arquivo',
    items: [
      { label: 'Novo documento', shortcut: 'Ctrl+N', action: 'new' },
      { label: 'Modelos de artigo', isTemplatesGroup: true },
      { label: 'Escolher pasta central…', action: 'open-folder' },
      { label: 'Importar ficheiro (.md)…', action: 'import-md' },
      { divider: true, label: '' },
      { label: 'Guardar', shortcut: 'Ctrl+S', action: 'save' },
      { label: 'Exportar Word (.DOCX)…', action: 'export-docx' },
      { label: 'Norma, Perfil & Capa…', action: 'profile-cover' },
      { label: 'Transferir Markdown (.md)', action: 'download-md' },
      { label: 'Imprimir / Guardar PDF…', shortcut: 'Ctrl+P', action: 'print' },
      { divider: true, label: '' },
      { label: 'Metadados do artigo…', action: 'metadata' },
      { label: 'Histórico de versões…', action: 'history' },
      { divider: true, label: '' },
      { label: 'Opções e Configurações…', shortcut: 'Ctrl+,', action: 'settings' },
    ],
  },
  {
    id: 'editar',
    label: 'Editar',
    items: [
      { label: 'Desfazer', shortcut: 'Ctrl+Z', action: 'undo' },
      { label: 'Refazer', shortcut: 'Ctrl+Y', action: 'redo' },
      { divider: true, label: '' },
      { label: 'Selecionar tudo', shortcut: 'Ctrl+A', action: 'select-all' },
      { label: 'Procurar e substituir…', shortcut: 'Ctrl+F', action: 'find' },
      { label: 'Alternar Maiúsc./Minúsc. (Aa)', shortcut: 'Shift+F3', action: 'transform-case' },
      { label: 'Limpar formatação', action: 'clear-format' },
    ],
  },
  {
    id: 'formatar',
    label: 'Formatar',
    items: [
      { label: 'Negrito', shortcut: 'Ctrl+B', action: 'bold' },
      { label: 'Itálico', shortcut: 'Ctrl+I', action: 'italic' },
      { label: 'Sublinhado', shortcut: 'Ctrl+U', action: 'underline' },
      { label: 'Rasurado', action: 'strike' },
      { label: 'Sobrescrito (x²)', action: 'superscript' },
      { label: 'Subscrito (x₂)', action: 'subscript' },
      { label: 'Realçar texto', shortcut: 'Ctrl+Shift+H', action: 'highlight' },
      { label: 'Código em linha', action: 'inline-code' },
      { divider: true, label: '' },
      { label: 'Alinhar à esquerda', shortcut: 'Ctrl+Shift+L', action: 'align-left' },
      { label: 'Centrar', shortcut: 'Ctrl+Shift+E', action: 'align-center' },
      { label: 'Alinhar à direita', shortcut: 'Ctrl+Shift+R', action: 'align-right' },
      { label: 'Justificar', shortcut: 'Ctrl+Shift+J', action: 'align-justify' },
      { divider: true, label: '' },
      { label: 'Título (H1)', action: 'h1' },
      { label: 'Subtítulo (H2)', action: 'h2' },
      { label: 'Secção (H3)', action: 'h3' },
      { label: 'Parágrafo normal', action: 'paragraph' },
      { divider: true, label: '' },
      { label: 'Lista de marcadores', action: 'ul' },
      { label: 'Lista numerada', action: 'ol' },
      { label: 'Lista de tarefas', action: 'task' },
      { label: 'Aumentar indentação', action: 'indent' },
      { label: 'Diminuir indentação', action: 'outdent' },
      { label: 'Citação', action: 'quote' },
    ],
  },
  {
    id: 'ver',
    label: 'Ver',
    items: [
      { label: 'Folha de Edição', action: 'view-editor' },
      { label: 'Vista Paginada', action: 'view-preview' },
      { label: 'Vista Dividida', action: 'view-split' },
      { label: 'Código Markdown & YAML', action: 'view-markdown' },
      { divider: true, label: '' },
      { label: 'Zoom: Ampliar (+10%)', shortcut: 'Ctrl+=', action: 'zoom-in' },
      { label: 'Zoom: Reduzir (-10%)', shortcut: 'Ctrl+-', action: 'zoom-out' },
      { label: 'Zoom: Repor 100%', shortcut: 'Ctrl+0', action: 'zoom-reset' },
      { label: 'Zoom: 75%', action: 'zoom-75' },
      { label: 'Zoom: 125%', action: 'zoom-125' },
      { label: 'Zoom: 150%', action: 'zoom-150' },
      { divider: true, label: '' },
      { label: 'Alternar painel Estrutura', action: 'toggle-left' },
      { label: 'Alternar painel Assistente (Lateral)', action: 'toggle-right' },
      { label: 'Assistente em Janela Própria…', shortcut: 'Alt+A', action: 'toggle-assistant-window' },
      { divider: true, label: '' },
      { label: 'Modo Foco (secção ativa)', action: 'toggle-focus' },
      { label: 'Modo Zen', action: 'toggle-zen' },
      { divider: true, label: '' },
      { label: 'Tema: Claro', action: 'theme-light' },
      { label: 'Tema: Cinza Suave (Anti-reflexo)', action: 'theme-soft-gray' },
      { label: 'Tema: Escuro', action: 'theme-dark' },
      { label: 'Tema: Alto Contraste', action: 'theme-high-contrast' },
      { label: 'Tema: Automático', action: 'theme-auto' },
    ],
  },
  {
    id: 'ferramentas',
    label: 'Ferramentas',
    items: [
      { label: 'Inserir Citação (@)…', action: 'insert-citation' },
      { label: 'Inserir Nota de Rodapé…', action: 'insert-footnote' },
      { label: 'Editor Visual de Equações…', action: 'insert-equation' },
      { label: 'Gráficos & Eixo Numérico…', action: 'insert-chart' },
      { label: 'Inserir Referência Cruzada (Fig./Tab.)…', action: 'insert-cross-ref' },
      { label: 'Quebra de Página', action: 'page-break' },
      { divider: true, label: '' },
      { label: 'Inserir tabela…', action: 'table' },
      { label: 'Legenda da tabela atual…', action: 'table-caption' },
      { label: 'Inserir bloco de código…', action: 'code' },
      { label: 'Inserir lista de tarefas', action: 'task' },
      { label: 'Inserir separador horizontal', action: 'hr' },
      { label: 'Inserir ligação…', shortcut: 'Ctrl+K', action: 'link' },
    ],
  },
  {
    id: 'assistente',
    label: 'Assistente',
    items: [
      { label: 'Estúdio de Planificação (janela grande)', action: 'assistant-expanded' },
      { divider: true, label: '' },
      { label: 'Fluxos guiados (6 Fases)', action: 'assistant-fases' },
      { label: 'Bússola de Pesquisa & Metodologia', action: 'assistant-bussola' },
      { label: 'Análise ao vivo do parágrafo', action: 'assistant-live' },
      { label: 'Argumentar (Walton, Toulmin & Cautela)', action: 'assistant-argumentar' },
      { label: 'Citações & Fichamento', action: 'assistant-citacoes' },
      { label: 'Planejar: Chuva de ideias & Ordem', action: 'assistant-brainstorm' },
      { label: 'Planejar: Motor 20Q', action: 'assistant-20q' },
      { label: 'Planejar: Oficina de 14 Esquemas', action: 'assistant-schemes' },
      { label: 'Revisão, Normas & Simulador de Banca', action: 'assistant-diag' },
      { label: 'Referência: Partículas de ligação (64)', action: 'assistant-connectors' },
      { label: 'Referência: Boas práticas e gramática', action: 'assistant-tips' },
    ],
  },
];

export const TopBar: React.FC<TopBarProps> = ({
  view,
  previewKind,
  theme,
  onThemeChange,
  zoom,
  uiLocale = 'pt',
  focusMode,
  onToggleFocus,
  zenMode,
  onToggleZen,
  leftOpen,
  onToggleLeft,
  rightOpen,
  onToggleRight,
  assistantExpanded = false,
  onTogglePlanningStudio,
  onMenuAction,
  dirty,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [templatesExpanded, setTemplatesExpanded] = useState(false);
  const [mobileMenuSection, setMobileMenuSection] = useState<string>('arquivo');
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'soft-gray', 'dark', 'high-contrast', 'auto'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    onThemeChange(next);
  };

  const themeLabels: Record<ThemeMode, string> = {
    light: 'Claro',
    'soft-gray': 'Cinza Suave (Anti-reflexo)',
    dark: 'Escuro',
    'high-contrast': 'Alto Contraste',
    auto: 'Automático',
  };

  const isActiveMenuEntry = (action?: MenuAction): boolean => {
    if (!action) return false;
    if (action === 'view-editor' && view === 'editor') return true;
    if (action === 'view-preview' && view === 'preview' && previewKind === 'paged') return true;
    if (action === 'view-split' && view === 'split') return true;
    if (action === 'view-markdown' && view === 'preview' && previewKind === 'markdown') return true;
    if (action === `theme-${theme}`) return true;
    if (action === 'zoom-75' && zoom === 75) return true;
    if (action === 'zoom-reset' && zoom === 100) return true;
    if (action === 'zoom-125' && zoom === 125) return true;
    if (action === 'zoom-150' && zoom === 150) return true;
    if (action === 'assistant-expanded' && assistantExpanded) return true;
    return false;
  };

  const renderMenuItems = (items: MenuEntry[]) =>
    items.map((item, idx) => {
      if (item.divider) {
        return (
          <div
            key={`div-${idx}`}
            className="my-1 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          />
        );
      }
      if (item.isTemplatesGroup) {
        return (
          <div key="templates-group">
            <button
              type="button"
              role="menuitem"
              aria-expanded={templatesExpanded}
              onClick={() => setTemplatesExpanded((v) => !v)}
              className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer font-medium"
            >
              <span>{item.label}</span>
              <span className="flex items-center gap-1 text-[10px] text-[var(--text-subtle)]">
                <span>{ARTICLE_TEMPLATES.length}</span>
                {templatesExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </span>
            </button>
            {templatesExpanded && (
              <div
                className="mx-2 my-1 py-1 pl-2 border-l space-y-0.5"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                {ARTICLE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      setTemplatesExpanded(false);
                      onMenuAction(`template:${tpl.id}`);
                    }}
                    className="w-full px-2 py-1 text-left rounded hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    <div className="text-[11.5px] font-medium text-[var(--text-ink)] truncate">
                      {tpl.name}
                    </div>
                    <div className="text-[10px] text-[var(--text-subtle)] truncate">
                      {tpl.category}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }
      const activeEntry = isActiveMenuEntry(item.action);
      return (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          onClick={() => {
            setOpenMenu(null);
            if (item.action) onMenuAction(item.action);
          }}
          className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            {activeEntry ? (
              <Check className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
            ) : (
              <span className="w-3 inline-block shrink-0" aria-hidden="true" />
            )}
            <span>{item.label}</span>
          </span>
          {item.action === 'zoom-reset' ? (
            <span className="font-code text-[11px] text-[var(--text-subtle)] ml-3">
              {zoom}% · {item.shortcut}
            </span>
          ) : (
            item.shortcut && (
              <span className="font-code text-[11px] text-[var(--text-subtle)] ml-4">
                {item.shortcut}
              </span>
            )
          )}
        </button>
      );
    });

  return (
    <header
      className="flex items-center justify-between gap-2 px-2.5 sm:px-4 h-12 border-b select-none shrink-0 relative z-30"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Zone 1: Brand + Menus (never overlaps right controls) */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink" ref={menuContainerRef}>
        <div className="flex items-center gap-2 shrink-0">
          <BookOpen className="w-4 h-4 text-[var(--accent-ink)]" aria-hidden="true" />
          <span className="hidden sm:inline font-editorial-display font-semibold text-base tracking-tight whitespace-nowrap">
            Scriptorium
          </span>
        </div>

        {/* Compact Menu trigger for < lg viewports */}
        <div className="lg:hidden relative shrink-0">
          <button
            type="button"
            aria-label="Abrir menus"
            aria-expanded={openMenu === '__mobile__'}
            onClick={() => setOpenMenu((c) => (c === '__mobile__' ? null : '__mobile__'))}
            className="px-2 py-1.5 rounded border text-xs font-medium flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          >
            <MenuIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden xs:inline">Menu</span>
          </button>

          {openMenu === '__mobile__' && (
            <div
              role="menu"
              className="fixed left-2.5 top-12 w-72 max-w-[calc(100vw-20px)] rounded-md border py-2 z-50 shadow-xl max-h-[80vh] overflow-y-auto"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div
                className="flex flex-wrap gap-1 px-2 pb-2 mb-1 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {MENUS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMobileMenuSection(m.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      mobileMenuSection === m.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {renderMenuItems(
                MENUS.find((m) => m.id === mobileMenuSection)?.items || MENUS[0].items
              )}
            </div>
          )}
        </div>

        {/* Desktop horizontal menu bar (lg+) */}
        <nav className="hidden lg:flex items-center gap-0.5 shrink-0" aria-label="Menu principal">
          {MENUS.map((menu) => {
            const localizedLabel =
              menu.id === 'arquivo'
                ? t(uiLocale, 'menuFile')
                : menu.id === 'editar'
                ? t(uiLocale, 'menuEdit')
                : menu.id === 'formatar'
                ? t(uiLocale, 'menuFormat')
                : menu.id === 'ver'
                ? t(uiLocale, 'menuView')
                : menu.id === 'ferramentas'
                ? t(uiLocale, 'menuTools')
                : t(uiLocale, 'menuAssistant');
            return (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  aria-expanded={openMenu === menu.id}
                  onClick={() => {
                    setOpenMenu((cur) => (cur === menu.id ? null : menu.id));
                    if (menu.id !== 'arquivo') setTemplatesExpanded(false);
                  }}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap flex items-center cursor-pointer ${
                    openMenu === menu.id
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span>{localizedLabel}</span>
                </button>

                {openMenu === menu.id && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-1 w-64 rounded-md border py-1 z-50 shadow-lg max-h-[78vh] overflow-y-auto"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    {renderMenuItems(menu.items)}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Zone 2 & 3: Simplified Right Controls + Primary Save CTA */}
      <div className="flex items-center gap-1.5 shrink-0">
        {!zenMode && (
          <button
            type="button"
            onClick={onToggleLeft}
            aria-label={leftOpen ? 'Recolher painel esquerdo' : 'Expandir painel esquerdo'}
            title={leftOpen ? 'Recolher Estrutura' : 'Mostrar Estrutura'}
            className={`p-1.5 rounded border transition-colors cursor-pointer ${
              leftOpen
                ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] border-[var(--border-strong)]'
                : 'text-[var(--text-muted)] border-transparent hover:border-[var(--border-hairline)]'
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        {/* Focus & Zen quick toggles only at xl+ (always available in Ver menu) */}
        <button
          type="button"
          onClick={onToggleFocus}
          aria-pressed={focusMode}
          aria-label="Alternar modo foco"
          title="Modo Foco (destaca apenas a secção do cursor)"
          className={`hidden xl:flex px-2 py-1.5 text-xs font-medium rounded border items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
            focusMode
              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-ink)]'
              : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)] hover:text-[var(--text-ink)]'
          }`}
        >
          <Focus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Foco</span>
        </button>

        <button
          type="button"
          onClick={onToggleZen}
          aria-pressed={zenMode}
          aria-label="Alternar modo Zen"
          title="Modo Zen (ocultar painéis laterais)"
          className={`hidden xl:flex p-1.5 rounded border cursor-pointer transition-colors ${
            zenMode
              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-ink)]'
              : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)] hover:text-[var(--text-ink)]'
          }`}
        >
          {zenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={cycleTheme}
          aria-label={`Tema atual: ${themeLabels[theme]}. Clique para alternar`}
          title={`Tema: ${themeLabels[theme]}`}
          className="p-1.5 rounded border flex items-center justify-center cursor-pointer transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-muted)',
          }}
        >
          {theme === 'light' ? (
            <Sun className="w-4 h-4" />
          ) : theme === 'soft-gray' ? (
            <Contrast className="w-4 h-4 opacity-75" />
          ) : theme === 'dark' ? (
            <Moon className="w-4 h-4" />
          ) : theme === 'high-contrast' ? (
            <Contrast className="w-4 h-4" />
          ) : (
            <Monitor className="w-4 h-4" />
          )}
        </button>

        {!zenMode && onTogglePlanningStudio && (
          <button
            type="button"
            onClick={onTogglePlanningStudio}
            aria-pressed={assistantExpanded}
            title={
              assistantExpanded
                ? 'Voltar ao modo de edição'
                : 'Abrir janela grande do assistente para planificar'
            }
            className={`hidden sm:flex px-2 py-1.5 text-xs font-medium rounded border items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
              assistantExpanded
                ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-ink)]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>{assistantExpanded ? 'Voltar ao Editor' : 'Janela grande'}</span>
          </button>
        )}

        {!zenMode && (
          <button
            type="button"
            onClick={onToggleRight}
            aria-label={rightOpen ? 'Recolher assistente de redação' : 'Expandir assistente de redação'}
            title={rightOpen ? 'Recolher Assistente' : 'Mostrar Assistente'}
            className={`p-1.5 rounded border transition-colors cursor-pointer ${
              rightOpen
                ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] border-[var(--border-strong)]'
                : 'text-[var(--text-muted)] border-transparent hover:border-[var(--border-hairline)]'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}

        <OfflineIndicator uiLocale={uiLocale} />
        <PWAInstallButton uiLocale={uiLocale} />

        <button
          type="button"
          onClick={() => onMenuAction('export-docx')}
          title="Exportar documento Word (.DOCX)"
          className="px-2.5 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1 whitespace-nowrap cursor-pointer hover:bg-[var(--bg-elevated)]"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        >
          <FileDown className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
          <span className="hidden md:inline">DOCX</span>
        </button>

        <button
          type="button"
          onClick={() => onMenuAction('save')}
          className="px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--accent-ink)',
            color: '#FFFFFF',
          }}
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{dirty ? `${t(uiLocale, 'save')} *` : t(uiLocale, 'save')}</span>
        </button>
      </div>
    </header>
  );
};
