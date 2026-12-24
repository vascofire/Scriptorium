import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookOpen,
  Captions,
  CheckSquare,
  ChevronRight,
  Clipboard,
  Code,
  Code2,
  Copy,
  Eraser,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  Link2,
  Quote,
  Scissors,
  Sparkles,
  Table,
  Tag,
  Underline,
  XCircle,
} from 'lucide-react';
import { CONNECTOR_GROUPS } from '../data/editorialData';
import { getConnectorIntentionGroups } from '../utils/journeyEngine';
import {
  ITEM_SEMANTIC_ROLE_GROUPS,
  SECTION_SEMANTIC_ROLE_GROUPS,
  getSemanticRoleLabel,
  type SemanticBlockRole,
} from '../utils/rigorousEvaluation';
import { useUiLocale } from '../contexts/UiLocaleContext';

export interface ContextMenuState {
  x: number;
  y: number;
  hasSelection: boolean;
  wordAtCursor: string;
  synonyms: string[];
  activeTag: string;
}

interface EditorContextMenuProps {
  menu: ContextMenuState;
  onClose: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onExecCmd: (cmd: string, value?: string) => void;
  onToggleInlineCode: () => void;
  onIndent: () => void;
  onOutdent: () => void;
  onReplaceWordWithSynonym: (originalWord: string, synonym: string) => void;
  onOpenInsertTable: () => void;
  onOpenTableCaption?: () => void;
  onOpenCrossRef?: () => void;
  onOpenInsertCode: () => void;
  onInsertTaskList: () => void;
  onOpenInsertLink: () => void;
  onInsertConnector?: (term: string) => void;
  onOpenConnectorsModal?: () => void;
  activeBlockRole?: SemanticBlockRole | null;
  onSetBlockSemanticRole?: (role: SemanticBlockRole | null) => void;
  onAnalyzeParagraph: () => void;
}

export const EditorContextMenu: React.FC<EditorContextMenuProps> = ({
  menu,
  onClose,
  onCut,
  onCopy,
  onPaste,
  onExecCmd,
  onToggleInlineCode,
  onIndent,
  onOutdent,
  onReplaceWordWithSynonym,
  onOpenInsertTable,
  onOpenTableCaption,
  onOpenCrossRef,
  onOpenInsertCode,
  onInsertTaskList,
  onOpenInsertLink,
  onInsertConnector,
  onOpenConnectorsModal,
  activeBlockRole = null,
  onSetBlockSemanticRole,
  onAnalyzeParagraph,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const [taggingOpen, setTaggingOpen] = useState(false);
  const [activeIntentionId, setActiveIntentionId] = useState<string | null>(null);

  const isHeadingBlock = /^H[1-6]$/i.test(menu.activeTag || '');
  const tagGroups = isHeadingBlock ? SECTION_SEMANTIC_ROLE_GROUPS : ITEM_SEMANTIC_ROLE_GROUPS;

  const intentionGroups = useMemo(
    () => getConnectorIntentionGroups(CONNECTOR_GROUPS, uiLocale),
    [uiLocale]
  );

  const activeIntention = useMemo(
    () => intentionGroups.find((ig) => ig.id === activeIntentionId) || null,
    [intentionGroups, activeIntentionId]
  );

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeIntentionId) {
          setActiveIntentionId(null);
        } else if (connectorsOpen) {
          setConnectorsOpen(false);
        } else if (taggingOpen) {
          setTaggingOpen(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [onClose, connectorsOpen, taggingOpen, activeIntentionId]);

  const menuWidth = 272;
  const estHeight = menu.synonyms.length > 0 ? 640 : 580;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const left = Math.max(8, Math.min(menu.x, vw - menuWidth - 8));
  const top = Math.max(8, Math.min(menu.y, vh - estHeight - 48));

  // Level 1 (intentions) & Level 2 (connectors) submenus: keep side-by-side without overlapping main menu
  const subWidth = 264;
  const l2Width = 258;
  const subMaxH = Math.min(460, Math.max(240, vh - 24));
  const estSubHeight = Math.min(subMaxH, intentionGroups.length * 33 + 88);
  const spaceRightForBoth = vw - 8 - (left + menuWidth + 4);
  const spaceLeftForBoth = left - 4 - 8;
  const neededForBoth = subWidth + 4 + l2Width;
  const flyLeft =
    spaceRightForBoth < neededForBoth && spaceLeftForBoth >= neededForBoth
      ? true
      : left + menuWidth + 4 + subWidth > vw - 8;
  const subLeft = flyLeft
    ? Math.max(8, left - subWidth - 4)
    : Math.min(vw - subWidth - 8, left + menuWidth + 4);
  const subTop = Math.max(12, Math.min(top + 200, vh - estSubHeight - 12));

  // Level 2 (connectors) submenu fixed adjacent to Level 1 & clamped inside viewport
  const l2MaxH = Math.min(420, Math.max(220, vh - 24));
  const estL2Height = activeIntention
    ? Math.min(l2MaxH, activeIntention.group.items.length * 50 + 62)
    : 280;
  const l2FlyLeft = flyLeft
    ? subLeft - 4 - l2Width >= 8
    : subLeft + subWidth + 4 + l2Width > vw - 8;
  const l2Left = l2FlyLeft
    ? Math.max(8, subLeft - l2Width - 4)
    : Math.min(vw - l2Width - 8, subLeft + subWidth + 4);
  const l2Top = Math.max(12, Math.min(subTop, vh - estL2Height - 12));

  const itemBtn =
    'w-full px-3 py-1.5 text-left text-sm flex items-center justify-between gap-2 hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer transition-colors';

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      ref={ref}
      id="editorContextMenu"
      role="menu"
      aria-label={pick('Menu contextual do editor', 'Editor context menu')}
      className="fixed z-50 rounded-md border py-1.5 shadow-xl select-none"
      style={{
        left: `${left}px`,
        top: `${top}px`,
        width: `${menuWidth}px`,
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
      }}
    >
      {/* Clipboard */}
      <button type="button" role="menuitem" onClick={() => runAndClose(onCut)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <Scissors className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Cortar', 'Cut')}</span>
        </span>
        <span className="font-code text-[13px] text-[var(--text-subtle)]">Ctrl+X</span>
      </button>
      <button type="button" role="menuitem" onClick={() => runAndClose(onCopy)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <Copy className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Copiar', 'Copy')}</span>
        </span>
        <span className="font-code text-[13px] text-[var(--text-subtle)]">Ctrl+C</span>
      </button>
      <button type="button" role="menuitem" onClick={() => runAndClose(onPaste)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <Clipboard className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Colar', 'Paste')}</span>
        </span>
        <span className="font-code text-[13px] text-[var(--text-subtle)]">Ctrl+V</span>
      </button>

      {/* Synonyms section if cursor/selection matches editorial dictionary */}
      {menu.synonyms.length > 0 && menu.wordAtCursor && (
        <>
          <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />
          <div className="px-3 py-1">
            <div className="text-[13.5px] font-semibold text-[var(--text-subtle)] mb-1">
              {pick(`Sinónimos para “${menu.wordAtCursor}”`, `Synonyms for “${menu.wordAtCursor}”`)}
            </div>
            <div className="flex flex-wrap gap-1">
              {menu.synonyms.slice(0, 5).map((syn) => (
                <button
                  key={syn}
                  type="button"
                  onClick={() =>
                    runAndClose(() => onReplaceWordWithSynonym(menu.wordAtCursor, syn))
                  }
                  className="px-2 py-0.5 rounded border text-[14px] font-medium hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)] cursor-pointer"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {syn}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Inline styles row */}
      <div className="px-2.5 py-1 flex items-center justify-between gap-1">
        <button
          type="button"
          title={pick('Negrito', 'Bold')}
          aria-label={pick('Negrito', 'Bold')}
          onClick={() => runAndClose(() => onExecCmd('bold'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Itálico', 'Italic')}
          aria-label={pick('Itálico', 'Italic')}
          onClick={() => runAndClose(() => onExecCmd('italic'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Sublinhado', 'Underline')}
          aria-label={pick('Sublinhado', 'Underline')}
          onClick={() => runAndClose(() => onExecCmd('underline'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Código em linha', 'Inline code')}
          aria-label={pick('Código em linha', 'Inline code')}
          onClick={() => runAndClose(onToggleInlineCode)}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Citação', 'Blockquote')}
          aria-label={pick('Citação', 'Blockquote')}
          onClick={() => runAndClose(() => onExecCmd('formatBlock', 'BLOCKQUOTE'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title={pick('Limpar formatação', 'Clear formatting')}
          aria-label={pick('Limpar formatação', 'Clear formatting')}
          onClick={() => runAndClose(() => onExecCmd('removeFormat'))}
          className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-ink)] cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Block quick-convert */}
      <div className="px-2.5 py-1 flex items-center gap-1">
        {(['P', 'H1', 'H2', 'H3'] as const).map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => runAndClose(() => onExecCmd('formatBlock', tag))}
            className={`flex-1 py-1 rounded border text-[14px] font-semibold cursor-pointer ${
              menu.activeTag === tag
                ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)] text-[var(--accent-ink)]'
                : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            {tag === 'P' ? pick('Texto', 'Text') : tag}
          </button>
        ))}
      </div>

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Indent / Outdent */}
      <button type="button" role="menuitem" onClick={() => runAndClose(onIndent)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <IndentIncrease className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Aumentar indentação', 'Increase indent')}</span>
        </span>
      </button>
      <button type="button" role="menuitem" onClick={() => runAndClose(onOutdent)} className={itemBtn}>
        <span className="flex items-center gap-2">
          <IndentDecrease className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Diminuir indentação', 'Decrease indent')}</span>
        </span>
      </button>

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Two-level intention-first Connectors submenu */}
      {(onInsertConnector || onOpenConnectorsModal) && (
        <div className="relative">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={connectorsOpen}
            onClick={() => {
              setTaggingOpen(false);
              setConnectorsOpen((v) => !v);
              setActiveIntentionId(null);
            }}
            className={itemBtn}
            style={{
              backgroundColor: connectorsOpen ? 'var(--accent-soft)' : undefined,
              color: connectorsOpen ? 'var(--accent-ink)' : undefined,
            }}
          >
            <span className="flex items-center gap-2 font-medium">
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              <span>{pick('Inserir conectivo', 'Insert connector')}</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          </button>

          {connectorsOpen && (
            <div
              role="menu"
              aria-label={pick('Intenção do conectivo', 'Connector intention')}
              className="fixed overflow-y-auto rounded-md border py-1.5 shadow-xl z-[55]"
              style={{
                left: `${subLeft}px`,
                top: `${subTop}px`,
                width: `${subWidth}px`,
                maxHeight: `${subMaxH}px`,
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="px-3 py-1 text-[12px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                {pick('Qual é a tua intenção?', 'What is your intention?')}
              </div>

              {intentionGroups.map((ig) => {
                const isActive = activeIntentionId === ig.id;
                return (
                  <button
                    key={ig.id}
                    type="button"
                    role="menuitem"
                    aria-haspopup="menu"
                    aria-expanded={isActive}
                    onClick={() => setActiveIntentionId(isActive ? null : ig.id)}
                    className="w-full px-3 py-1.5 text-left text-[13.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-[var(--bg-surface)]"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-soft)' : undefined,
                      color: isActive ? 'var(--accent-ink)' : 'var(--text-ink)',
                      fontWeight: isActive ? 600 : 400,
                    }}
                  >
                    <span className="truncate">{ig.intentionLabel}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
                  </button>
                );
              })}

              {onOpenConnectorsModal && (
                <>
                  <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => runAndClose(onOpenConnectorsModal)}
                    className="w-full px-3 py-1.5 text-left text-[13.5px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--bg-surface)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span>{pick('Ver todos com exemplos…', 'Browse all with examples…')}</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* Level 2: Connectors for chosen intention */}
          {connectorsOpen && activeIntention && onInsertConnector && (
            <div
              role="menu"
              aria-label={activeIntention.intentionLabel}
              className="fixed overflow-y-auto rounded-md border py-1.5 shadow-2xl z-[60]"
              style={{
                left: `${l2Left}px`,
                top: `${l2Top}px`,
                width: `${l2Width}px`,
                maxHeight: `${l2MaxH}px`,
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="px-3 py-1 border-b mb-1" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="text-[12.5px] font-semibold text-[var(--accent-ink)] leading-snug">
                  {activeIntention.intentionLabel}
                </div>
                <div className="text-[11.5px] text-[var(--text-subtle)] leading-snug">
                  {activeIntention.shortHint}
                </div>
              </div>
              {activeIntention.group.items.map((conn) => (
                <button
                  key={conn.term}
                  type="button"
                  role="menuitem"
                  onClick={() => runAndClose(() => onInsertConnector(conn.term))}
                  title={conn.meaning}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
                >
                  <div className="text-[14px] font-medium text-[var(--text-ink)]">{conn.term}</div>
                  <div className="text-[12px] text-[var(--text-subtle)] truncate">
                    {conn.meaning}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Insertions */}
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onOpenInsertLink)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <LinkIcon className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir ligação…', 'Insert link…')}</span>
        </span>
        <span className="font-code text-[13px] text-[var(--text-subtle)]">Ctrl+K</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onInsertTaskList)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <CheckSquare className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir lista de tarefas', 'Insert task checklist')}</span>
        </span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onOpenInsertTable)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <Table className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir tabela…', 'Insert table…')}</span>
        </span>
      </button>
      {onOpenTableCaption && (
        <button
          type="button"
          role="menuitem"
          onClick={() => runAndClose(onOpenTableCaption)}
          className={itemBtn}
        >
          <span className="flex items-center gap-2">
            <Captions className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
            <span>{pick('Legenda da tabela atual…', 'Current table caption…')}</span>
          </span>
        </button>
      )}
      {onOpenCrossRef && (
        <button
          type="button"
          role="menuitem"
          onClick={() => runAndClose(onOpenCrossRef)}
          className={itemBtn}
        >
          <span className="flex items-center gap-2">
            <Link2 className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
            <span>{pick('Inserir referência cruzada…', 'Insert cross-reference…')}</span>
          </span>
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onOpenInsertCode)}
        className={itemBtn}
      >
        <span className="flex items-center gap-2">
          <Code className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
          <span>{pick('Inserir bloco de código…', 'Insert code block…')}</span>
        </span>
      </button>

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {/* Semantic Tagging Submenu */}
      {onSetBlockSemanticRole && (
        <div className="relative">
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={taggingOpen}
            onClick={() => {
              setConnectorsOpen(false);
              setActiveIntentionId(null);
              setTaggingOpen((v) => !v);
            }}
            className={itemBtn}
            style={{
              backgroundColor: taggingOpen ? 'var(--accent-soft)' : undefined,
              color: taggingOpen ? 'var(--accent-ink)' : undefined,
            }}
          >
            <span className="flex items-center gap-2 font-medium min-w-0">
              <Tag className="w-3.5 h-3.5 shrink-0 text-[var(--accent-ink)]" />
              <span className="truncate">
                {isHeadingBlock
                  ? pick('Etiquetar secção…', 'Tag section…')
                  : pick('Etiquetar parte…', 'Tag block…')}
              </span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
          </button>

          {taggingOpen && (
            <div
              role="menu"
              data-testid="context-semantic-tag-menu"
              aria-label={
                isHeadingBlock
                  ? pick('Papel da secção', 'Section role')
                  : pick('Papel deste bloco', 'Block role')
              }
              className="fixed overflow-y-auto rounded-md border py-1.5 shadow-xl z-[55]"
              style={{
                left: `${subLeft}px`,
                top: `${Math.max(12, Math.min(top + 180, vh - Math.min(410, Math.max(220, vh - 64)) - 52))}px`,
                width: `${subWidth}px`,
                maxHeight: `${Math.min(410, Math.max(220, vh - 64))}px`,
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              {activeBlockRole && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => runAndClose(() => onSetBlockSemanticRole(null))}
                    className="w-full px-3 py-1.5 text-left text-[13px] flex items-center gap-2 cursor-pointer hover:bg-[var(--bg-surface)] text-[var(--warn-ink)] font-medium"
                  >
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{pick('Remover etiqueta atual', 'Remove current tag')}</span>
                  </button>
                  <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />
                </>
              )}

              {tagGroups.map((grp) => (
                <div key={grp.id} className="mb-1 last:mb-0">
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                    {uiLocale === 'en' ? grp.labelEn : grp.labelPt}
                  </div>
                  {grp.roles.map((role) => {
                    const selected = activeBlockRole === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        role="menuitem"
                        onClick={() => runAndClose(() => onSetBlockSemanticRole(role))}
                        className="w-full px-3 py-1 text-left text-[13px] flex items-center justify-between gap-2 cursor-pointer hover:bg-[var(--bg-surface)]"
                        style={{
                          backgroundColor: selected ? 'var(--accent-soft)' : undefined,
                          color: selected ? 'var(--accent-ink)' : 'var(--text-ink)',
                          fontWeight: selected ? 600 : 400,
                        }}
                      >
                        <span className="truncate">{getSemanticRoleLabel(role, uiLocale)}</span>
                        {selected && <span className="text-[11px]">✓</span>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Assistant Trigger */}
      <button
        type="button"
        role="menuitem"
        onClick={() => runAndClose(onAnalyzeParagraph)}
        className={`${itemBtn} font-medium`}
      >
        <span className="flex items-center gap-2 text-[var(--accent-ink)] min-w-0">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{pick('Guiar secção no Assistente', 'Guide section in Assistant')}</span>
        </span>
      </button>
    </div>
  );
};
