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
import { pickLocale, t } from '../utils/i18n';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

export type MenuAction =
  | 'new'
  | `template:${string}`
  | 'open-folder'
  | 'import-md'
  | 'import-docx'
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
  | 'assistant-tips'
  | 'open-instrument-studio';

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

function buildMenus(uiLocale: UiLocale): { id: string; label: string; items: MenuEntry[] }[] {
  const p = <T,>(pt: T, en: T): T => pickLocale(uiLocale, pt, en);
  return [
    {
      id: 'arquivo',
      label: t(uiLocale, 'menuFile'),
      items: [
        { label: p('Novo documento', 'New document'), shortcut: 'Ctrl+N', action: 'new' },
        { label: p('Modelos de artigo', 'Document templates'), isTemplatesGroup: true },
        { label: p('Escolher pasta central…', 'Choose central folder…'), action: 'open-folder' },
        { label: p('Importar ficheiro (.md)…', 'Import Markdown (.md)…'), action: 'import-md' },
        { label: p('Importar Word (.DOCX)…', 'Import Word (.DOCX)…'), action: 'import-docx' },
        { divider: true, label: '' },
        { label: t(uiLocale, 'save'), shortcut: 'Ctrl+S', action: 'save' },
        { label: p('Exportar Word (.DOCX)…', 'Export Word / LaTeX / ZIP…'), action: 'export-docx' },
        { label: p('Norma, Perfil & Capa…', 'Standard, Profile & Cover…'), action: 'profile-cover' },
        { label: p('Transferir Markdown (.md)', 'Download Markdown (.md)'), action: 'download-md' },
        { label: p('Imprimir / Guardar PDF…', 'Print / Save as PDF…'), shortcut: 'Ctrl+P', action: 'print' },
        { divider: true, label: '' },
        { label: p('Metadados do artigo…', 'Document metadata…'), action: 'metadata' },
        { label: p('Histórico de versões…', 'Version history…'), action: 'history' },
        { divider: true, label: '' },
        { label: p('Opções e Configurações…', 'Options & Settings…'), shortcut: 'Ctrl+,', action: 'settings' },
      ],
    },
    {
      id: 'editar',
      label: t(uiLocale, 'menuEdit'),
      items: [
        { label: p('Desfazer', 'Undo'), shortcut: 'Ctrl+Z', action: 'undo' },
        { label: p('Refazer', 'Redo'), shortcut: 'Ctrl+Y', action: 'redo' },
        { divider: true, label: '' },
        { label: p('Selecionar tudo', 'Select all'), shortcut: 'Ctrl+A', action: 'select-all' },
        { label: p('Procurar e substituir…', 'Find and replace…'), shortcut: 'Ctrl+F', action: 'find' },
        { label: p('Alternar Maiúsc./Minúsc. (Aa)', 'Cycle Case (Aa)'), shortcut: 'Shift+F3', action: 'transform-case' },
        { label: p('Limpar formatação', 'Clear formatting'), action: 'clear-format' },
      ],
    },
    {
      id: 'formatar',
      label: t(uiLocale, 'menuFormat'),
      items: [
        { label: p('Negrito', 'Bold'), shortcut: 'Ctrl+B', action: 'bold' },
        { label: p('Itálico', 'Italic'), shortcut: 'Ctrl+I', action: 'italic' },
        { label: p('Sublinhado', 'Underline'), shortcut: 'Ctrl+U', action: 'underline' },
        { label: p('Rasurado', 'Strikethrough'), action: 'strike' },
        { label: p('Sobrescrito (x²)', 'Superscript (x²)'), action: 'superscript' },
        { label: p('Subscrito (x₂)', 'Subscript (x₂)'), action: 'subscript' },
        { label: p('Realçar texto', 'Highlight text'), shortcut: 'Ctrl+Shift+H', action: 'highlight' },
        { label: p('Código em linha', 'Inline code'), action: 'inline-code' },
        { divider: true, label: '' },
        { label: p('Alinhar à esquerda', 'Align left'), shortcut: 'Ctrl+Shift+L', action: 'align-left' },
        { label: p('Centrar', 'Center'), shortcut: 'Ctrl+Shift+E', action: 'align-center' },
        { label: p('Alinhar à direita', 'Align right'), shortcut: 'Ctrl+Shift+R', action: 'align-right' },
        { label: p('Justificar', 'Justify'), shortcut: 'Ctrl+Shift+J', action: 'align-justify' },
        { divider: true, label: '' },
        { label: p('Título (H1)', 'Heading 1 (H1)'), action: 'h1' },
        { label: p('Subtítulo (H2)', 'Heading 2 (H2)'), action: 'h2' },
        { label: p('Secção (H3)', 'Heading 3 (H3)'), action: 'h3' },
        { label: p('Parágrafo normal', 'Normal paragraph'), action: 'paragraph' },
        { divider: true, label: '' },
        { label: p('Lista de marcadores', 'Bulleted list'), action: 'ul' },
        { label: p('Lista numerada', 'Numbered list'), action: 'ol' },
        { label: p('Lista de tarefas', 'Task checklist'), action: 'task' },
        { label: p('Aumentar indentação', 'Increase indent'), action: 'indent' },
        { label: p('Diminuir indentação', 'Decrease indent'), action: 'outdent' },
        { label: p('Citação', 'Blockquote'), action: 'quote' },
      ],
    },
    {
      id: 'ver',
      label: t(uiLocale, 'menuView'),
      items: [
        { label: p('Folha de Edição', 'Editing Sheet'), action: 'view-editor' },
        { label: p('Vista Paginada', 'Paged Preview'), action: 'view-preview' },
        { label: p('Vista Dividida', 'Split View'), action: 'view-split' },
        { label: p('Código Markdown & YAML', 'Markdown & YAML Code'), action: 'view-markdown' },
        { divider: true, label: '' },
        { label: p('Zoom: Ampliar (+10%)', 'Zoom In (+10%)'), shortcut: 'Ctrl+=', action: 'zoom-in' },
        { label: p('Zoom: Reduzir (-10%)', 'Zoom Out (-10%)'), shortcut: 'Ctrl+-', action: 'zoom-out' },
        { label: p('Zoom: Repor 100%', 'Zoom: Reset 100%'), shortcut: 'Ctrl+0', action: 'zoom-reset' },
        { label: 'Zoom: 75%', action: 'zoom-75' },
        { label: 'Zoom: 125%', action: 'zoom-125' },
        { label: 'Zoom: 150%', action: 'zoom-150' },
        { divider: true, label: '' },
        { label: p('Alternar painel Estrutura', 'Toggle Outline panel'), action: 'toggle-left' },
        { label: p('Alternar painel Assistente (Lateral)', 'Toggle Assistant panel (Sidebar)'), action: 'toggle-right' },
        { label: p('Assistente em Janela Própria…', 'Assistant Floating Window…'), shortcut: 'Alt+A', action: 'toggle-assistant-window' },
        { divider: true, label: '' },
        { label: p('Foco (esbater resto)', 'Focus (dim rest)'), action: 'toggle-focus' },
        { label: p('Modo Zen', 'Zen Mode'), action: 'toggle-zen' },
        { divider: true, label: '' },
        { label: p('Tema: Claro', 'Theme: Light'), action: 'theme-light' },
        { label: p('Tema: Cinza Suave (Anti-reflexo)', 'Theme: Soft Gray (Anti-glare)'), action: 'theme-soft-gray' },
        { label: p('Tema: Escuro', 'Theme: Dark'), action: 'theme-dark' },
        { label: p('Tema: Alto Contraste', 'Theme: High Contrast'), action: 'theme-high-contrast' },
        { label: p('Tema: Automático', 'Theme: Auto (System)'), action: 'theme-auto' },
      ],
    },
    {
      id: 'ferramentas',
      label: t(uiLocale, 'menuTools'),
      items: [
        { label: p('Inserir Citação (@)…', 'Insert Citation (@)…'), action: 'insert-citation' },
        { label: p('Inserir Nota de Rodapé…', 'Insert Footnote…'), action: 'insert-footnote' },
        { label: p('Editor Visual de Equações…', 'Visual Equation Editor…'), action: 'insert-equation' },
        { label: p('Gráficos & Eixo Numérico…', 'Charts & Number Line…'), action: 'insert-chart' },
        { label: p('Questionários & Guiões de Entrevista…', 'Questionnaires & Interview Guides…'), action: 'open-instrument-studio' },
        { label: p('Inserir Referência Cruzada (Fig./Tab.)…', 'Insert Cross-Reference (Fig./Tab.)…'), action: 'insert-cross-ref' },
        { label: p('Quebra de Página', 'Page Break'), action: 'page-break' },
        { divider: true, label: '' },
        { label: p('Inserir tabela…', 'Insert table…'), action: 'table' },
        { label: p('Legenda da tabela atual…', 'Current table caption…'), action: 'table-caption' },
        { label: p('Inserir bloco de código…', 'Insert code block…'), action: 'code' },
        { label: p('Inserir lista de tarefas', 'Insert task checklist'), action: 'task' },
        { label: p('Inserir separador horizontal', 'Insert horizontal rule'), action: 'hr' },
        { label: p('Inserir ligação…', 'Insert link…'), shortcut: 'Ctrl+K', action: 'link' },
      ],
    },
    {
      id: 'assistente',
      label: t(uiLocale, 'menuAssistant'),
      items: [
        { label: p('Estúdio de Planificação (janela grande)', 'Planning Studio (floating window)'), action: 'assistant-expanded' },
        { label: p('Sub-assistente: Questionários & Guiões…', 'Sub-assistant: Questionnaires & Guides…'), action: 'open-instrument-studio' },
        { divider: true, label: '' },
        { label: p('Fluxos guiados (6 Fases)', 'Guided flows (6 Phases)'), action: 'assistant-fases' },
        { label: p('Bússola de Pesquisa & Metodologia', 'Research Compass & Methodology'), action: 'assistant-bussola' },
        { label: p('Análise ao vivo do parágrafo', 'Live paragraph analysis'), action: 'assistant-live' },
        { label: p('Argumentar (Walton, Toulmin & Cautela)', 'Argue (Walton, Toulmin & Hedging)'), action: 'assistant-argumentar' },
        { label: p('Citações & Fichamento', 'Citations & Reading Notes'), action: 'assistant-citacoes' },
        { label: p('Planejar: Chuva de ideias & Ordem', 'Plan: Brainstorming & Order'), action: 'assistant-brainstorm' },
        { label: p('Planejar: Motor 20Q', 'Plan: 20Q Engine'), action: 'assistant-20q' },
        { label: p('Planejar: Oficina de 14 Esquemas', 'Plan: 14 Schemes Workshop'), action: 'assistant-schemes' },
        { label: p('Revisão, Normas & Simulador de Banca', 'Review, Standards & Defense Jury'), action: 'assistant-diag' },
        { label: p('Referência: Partículas de ligação (64)', 'Guide: Linking transitions (64)'), action: 'assistant-connectors' },
        { label: p('Referência: Boas práticas e gramática', 'Guide: Best practices & grammar'), action: 'assistant-tips' },
      ],
    },
  ];
}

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

  const menus = buildMenus(uiLocale);
  const p = <T,>(pt: T, en: T): T => pickLocale(uiLocale, pt, en);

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
    light: p('Claro', 'Light'),
    'soft-gray': p('Cinza Suave (Anti-reflexo)', 'Soft Gray (Anti-glare)'),
    dark: p('Escuro', 'Dark'),
    'high-contrast': p('Alto Contraste', 'High Contrast'),
    auto: p('Automático', 'Auto'),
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
              className="w-full px-3 py-1.5 text-left text-sm flex items-center justify-between hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer font-medium"
            >
              <span>{item.label}</span>
              <span className="flex items-center gap-1 text-[13px] text-[var(--text-subtle)]">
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
                    <div className="text-[14.5px] font-medium text-[var(--text-ink)] truncate">
                      {p(tpl.name, tpl.nameEn || tpl.name)}
                    </div>
                    <div className="text-[13px] text-[var(--text-subtle)] truncate">
                      {p(tpl.category, tpl.categoryEn || tpl.category)}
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
          className="w-full px-3 py-1.5 text-left text-sm flex items-center justify-between hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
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
            <span className="font-code text-[14px] text-[var(--text-subtle)] ml-3">
              {zoom}% · {item.shortcut}
            </span>
          ) : (
            item.shortcut && (
              <span className="font-code text-[14px] text-[var(--text-subtle)] ml-4">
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
            aria-label={p('Abrir menus', 'Open menus')}
            aria-expanded={openMenu === '__mobile__'}
            onClick={() => setOpenMenu((c) => (c === '__mobile__' ? null : '__mobile__'))}
            className="px-2 py-1.5 rounded border text-sm font-medium flex items-center gap-1 cursor-pointer"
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
              className="fixed left-2.5 top-12 w-80 max-w-[calc(100vw-20px)] rounded-md border py-2 z-50 shadow-xl max-h-[80vh] overflow-y-auto"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div
                className="flex flex-wrap gap-1 px-2 pb-2 mb-1 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {menus.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMobileMenuSection(m.id)}
                    className={`px-2 py-1 rounded text-[14px] font-medium cursor-pointer ${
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
                menus.find((m) => m.id === mobileMenuSection)?.items || menus[0].items
              )}
            </div>
          )}
        </div>

        {/* Desktop horizontal menu bar (lg+) */}
        <nav className="hidden lg:flex items-center gap-0.5 shrink-0" aria-label={p('Menu principal', 'Main menu')}>
          {menus.map((menu) => {
            return (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  aria-expanded={openMenu === menu.id}
                  onClick={() => {
                    setOpenMenu((cur) => (cur === menu.id ? null : menu.id));
                    if (menu.id !== 'arquivo') setTemplatesExpanded(false);
                  }}
                  className={`px-2 py-1.5 text-sm font-medium rounded transition-colors whitespace-nowrap flex items-center cursor-pointer ${
                    openMenu === menu.id
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span>{menu.label}</span>
                </button>

                {openMenu === menu.id && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-1 w-80 rounded-md border py-1 z-50 shadow-lg max-h-[78vh] overflow-y-auto"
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
            aria-label={leftOpen ? p('Recolher painel esquerdo', 'Collapse left panel') : p('Expandir painel esquerdo', 'Expand left panel')}
            title={leftOpen ? p('Recolher Estrutura', 'Hide Outline') : p('Mostrar Estrutura', 'Show Outline')}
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
          aria-label={p('Alternar modo foco', 'Toggle focus mode')}
          title={p(
            'Modo Foco (atenua blocos fora do cursor; distinto do ícone Olho para isolar uma secção)',
            'Focus Mode (dims blocks outside cursor; distinct from Outline Eye section isolation)'
          )}
          className={`hidden xl:flex px-2 py-1.5 text-sm font-medium rounded border items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
            focusMode
              ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-ink)]'
              : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)] hover:text-[var(--text-ink)]'
          }`}
        >
          <Focus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(uiLocale, 'focusMode')}</span>
        </button>

        <button
          type="button"
          onClick={onToggleZen}
          aria-pressed={zenMode}
          aria-label={p('Alternar modo Zen', 'Toggle Zen mode')}
          title={p('Modo Zen (ocultar painéis laterais)', 'Zen Mode (hide side panels)')}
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
          aria-label={p(`Tema atual: ${themeLabels[theme]}. Clique para alternar`, `Current theme: ${themeLabels[theme]}. Click to switch`)}
          title={p(`Tema: ${themeLabels[theme]}`, `Theme: ${themeLabels[theme]}`)}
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
                ? p('Voltar ao modo de edição', 'Back to editor mode')
                : p('Abrir janela grande do assistente para planificar', 'Open floating assistant studio')
            }
            className={`hidden sm:flex px-2 py-1.5 text-sm font-medium rounded border items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
              assistantExpanded
                ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-ink)]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>{assistantExpanded ? p('Voltar ao Editor', 'Back to Editor') : p('Janela grande', 'Floating Studio')}</span>
          </button>
        )}

        {!zenMode && (
          <button
            type="button"
            onClick={onToggleRight}
            aria-label={rightOpen ? p('Recolher assistente de redação', 'Collapse writing assistant') : p('Expandir assistente de redação', 'Expand writing assistant')}
            title={rightOpen ? p('Recolher Assistente', 'Hide Assistant') : p('Mostrar Assistente', 'Show Assistant')}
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
          title={p('Exportar documento Word (.DOCX)', 'Export Word (.DOCX) / LaTeX / ZIP')}
          className="px-2.5 py-1.5 text-sm font-medium rounded-md border flex items-center gap-1 whitespace-nowrap cursor-pointer hover:bg-[var(--bg-elevated)]"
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
          className="px-2.5 sm:px-3 py-1.5 text-sm font-semibold rounded-md flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90"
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
