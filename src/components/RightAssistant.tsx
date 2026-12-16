import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  GitFork,
  GripHorizontal,
  Info,
  Layers,
  Lightbulb,
  ListOrdered,
  Lock,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { DEFAULT_WORK_MODES, SOURCE_REFS } from '../data/academicCatalog';
import {
  CONNECTOR_GROUPS,
  DISSERTATION_SCHEMES,
  WRITING_STYLES,
} from '../data/editorialData';
import type {
  BrainstormCard,
  BrainstormCategory,
  ConnectorItem,
  ParagraphCoachReport,
  ParagraphRole,
  ReadingNoteCard,
  SchemeId,
  TwentyQAnswer,
  TwentyQTargetId,
  WritingAnalysisReport,
  WritingStyleId,
} from '../types/editor';
import {
  BRAINSTORM_CATEGORY_META,
  buildDraftFromBrainstorm,
  buildSchemeDraftHtml,
  computeIdealCardOrder,
  evaluateTwentyQ,
  findConnectorDetails,
  generateBrainstormPrompts,
  mapBrainstormCardsToSchemeFields,
  pickNextTwentyQQuestion,
  styleIdToSchemeId,
  suggestSchemeFromCards,
} from '../utils/writingAssistant';
import { buildZettelSynthesisHtml, getConnectedNotes } from '../utils/zettelkasten';
import { ArgumentationPanel } from './assistant/ArgumentationPanel';
import { CitationsNotesPanel, type CitationsSubTab } from './assistant/CitationsNotesPanel';
import { CompassMethodPanel } from './assistant/CompassMethodPanel';
import { ConnectorsReferencePanel } from './assistant/ConnectorsReferencePanel';
import { LiveCoachAcademicBlock } from './assistant/LiveCoachAcademicBlock';
import { PhaseFlowPanel } from './assistant/PhaseFlowPanel';
import { ReviewJuryPanel } from './assistant/ReviewJuryPanel';
import { WritingGuidePanel } from './assistant/WritingGuidePanel';
import { SourceTag } from './SourceTag';
import { useUiLocale } from '../contexts/UiLocaleContext';
import { getLocalizedWorkMode } from '../utils/i18n';

export type AssistantTab = 'planejar' | 'live' | 'citacoes' | 'revisao';
export type PlanningSubTab = 'fases' | 'bussola' | 'ideias' | '20q' | 'esquemas';
export type LiveSubTab = 'coach' | 'argumentar' | 'conectivos';
export type ReviewSubTab = 'revisao' | 'guia';

const BRAINSTORM_STORAGE_KEY = 'scriptorium-brainstorm-v1';
const FLOAT_WIN_STORAGE_KEY = 'scriptorium-assistant-float-v1';

interface FloatingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function getDefaultFloatingRect(): FloatingRect {
  if (typeof window === 'undefined') {
    return { x: 260, y: 84, width: 760, height: 560 };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.max(440, Math.min(840, Math.round(vw * 0.56)));
  const height = Math.max(380, Math.min(680, Math.round(vh - 140)));
  const x = Math.max(16, vw - width - 24);
  const y = Math.max(56, Math.round((vh - height) / 2));
  return { x, y, width, height };
}

function clampFloatingRect(rect: FloatingRect): FloatingRect {
  if (typeof window === 'undefined') return rect;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.max(380, Math.min(vw - 24, rect.width));
  const height = Math.max(320, Math.min(vh - 64, rect.height));
  const x = Math.max(12, Math.min(vw - width - 12, rect.x));
  const y = Math.max(44, Math.min(vh - 56, rect.y));
  return { x, y, width, height };
}

interface RightAssistantProps {
  width: number;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  onCloseFloating?: () => void;
  activeTab: AssistantTab;
  onTabChange: (t: AssistantTab) => void;
  planningSubTab: PlanningSubTab;
  onPlanningSubTabChange: (s: PlanningSubTab) => void;
  liveSubTab: LiveSubTab;
  onLiveSubTabChange: (s: LiveSubTab) => void;
  reviewSubTab: ReviewSubTab;
  onReviewSubTabChange: (s: ReviewSubTab) => void;
  citationsSubTab?: CitationsSubTab;
  onCitationsSubTabChange?: (s: CitationsSubTab) => void;
  currentTitle: string;
  docHtml: string;
  headings: string[];
  paragraphs: string[];
  precedingHeading?: string;
  activeParagraphText: string;
  outline: import('../types/editor').OutlineNode[];
  projectConfig: import('../types/editor').ProjectConfig;
  activeProfile: import('../types/editor').InstitutionProfile;
  citations: import('../types/editor').CslReference[];
  readingNotes: ReadingNoteCard[];
  checkedChecklistIds: Record<string, boolean>;
  checklistSectionLinks: import('../types/editor').ChecklistSectionLinkMap;
  report: WritingAnalysisReport;
  paragraphCoach: ParagraphCoachReport;
  activeStyleId: WritingStyleId;
  onStyleChange: (styleId: WritingStyleId) => void;
  onChangeProjectConfig: (
    updater: (prev: import('../types/editor').ProjectConfig) => import('../types/editor').ProjectConfig
  ) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
  onJumpToOutlineIndex: (indexInParent: number) => void;
  onApplyQuickFix: (find: string, replace: string) => void;
  onInsertConnector: (term: string) => void;
  onInsertHtml: (html: string) => void;
  onApplySchemeHtml: (title: string, html: string) => void;
  onApplyTwentyQTarget: (targetId: TwentyQTargetId, mode: 'style' | 'draft') => void;
  onOpenCitationModal: () => void;
  onInsertCitation: (params: {
    ref: import('../types/editor').CslReference;
    mode: 'parenthetical' | 'narrative';
    locator?: string;
  }) => void;
  onUpdateCitation?: (ref: import('../types/editor').CslReference) => void;
  onEditCitation?: (ref: import('../types/editor').CslReference) => void;
  onDeleteCitation?: (id: string) => void;
  onDeduplicateCitations?: () => void;
  currentWordCount?: number;
  onAddReadingNote: (note: ReadingNoteCard) => void;
  onUpdateReadingNote?: (note: ReadingNoteCard) => void;
  onLinkReadingNotes?: (sourceId: string, targetId: string) => void;
  onUnlinkReadingNotes?: (sourceId: string, targetId: string) => void;
  onDeleteReadingNote: (id: string) => void;
  onToggleChecklistItem: (id: string) => void;
  onSetChecklistSectionLink: (itemId: string, headingText: string) => void;
  onBulkSetChecklistLinks: (nextMap: import('../types/editor').ChecklistSectionLinkMap) => void;
  onInsertPrismaDiagram: (caption: string, svgDataUrl: string) => void;
}

function categoriesForParagraphRole(role: ParagraphRole): BrainstormCategory[] {
  if (role === 'introducao' || role === 'titulo') return ['tese'];
  if (role === 'conclusao') return ['conclusao'];
  return ['argumento', 'causa', 'evidencia', 'consequencia', 'contraponto'];
}

export const RightAssistant: React.FC<RightAssistantProps> = ({
  width,
  expanded = false,
  onToggleExpanded,
  onCloseFloating,
  activeTab,
  onTabChange,
  planningSubTab,
  onPlanningSubTabChange,
  liveSubTab,
  onLiveSubTabChange,
  reviewSubTab,
  onReviewSubTabChange,
  citationsSubTab,
  onCitationsSubTabChange,
  currentTitle,
  docHtml,
  headings,
  paragraphs,
  precedingHeading = '',
  activeParagraphText,
  outline,
  projectConfig,
  activeProfile,
  citations,
  readingNotes,
  checkedChecklistIds,
  checklistSectionLinks,
  report,
  paragraphCoach,
  activeStyleId,
  onStyleChange,
  onChangeProjectConfig,
  onJumpToParagraph,
  onJumpToOutlineIndex,
  onApplyQuickFix,
  onInsertConnector,
  onInsertHtml,
  onApplySchemeHtml,
  onApplyTwentyQTarget,
  onOpenCitationModal,
  onInsertCitation,
  onUpdateCitation,
  onEditCitation,
  onDeleteCitation,
  onDeduplicateCitations,
  currentWordCount = 0,
  onAddReadingNote,
  onUpdateReadingNote,
  onLinkReadingNotes,
  onUnlinkReadingNotes,
  onDeleteReadingNote,
  onToggleChecklistItem,
  onSetChecklistSectionLink,
  onBulkSetChecklistLinks,
  onInsertPrismaDiagram,
}) => {
  const { uiLocale, pick, t } = useUiLocale();
  const activeModeDef = useMemo(() => {
    const raw = DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode) || DEFAULT_WORK_MODES[0];
    return { ...raw, ...getLocalizedWorkMode(uiLocale, raw.id, raw) };
  }, [projectConfig.mode, uiLocale]);
  const [connectorQuery, setConnectorQuery] = useState('');
  const [activeInfo, setActiveInfo] = useState<ConnectorItem | null>(null);
  const [liveExpandedConnectorId, setLiveExpandedConnectorId] = useState<string | null>(null);
  const [highlightedGrammarTitle, setHighlightedGrammarTitle] = useState<string | null>(null);
  const [expandedWhyIds, setExpandedWhyIds] = useState<Record<string, boolean>>({});
  const [isShaded, setIsShaded] = useState(false);

  const toggleWhy = (id: string) =>
    setExpandedWhyIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const resolveIssueSourceRef = (ruleRef: string) => {
    const low = (ruleRef || '').toLowerCase();
    if (low.includes('apa')) return SOURCE_REFS.APA7;
    if (low.includes('abnt')) return SOURCE_REFS.ABNT_14724_2024;
    if (low.includes('cars') || low.includes('swales')) return SOURCE_REFS.SWALES_CARS;
    if (low.includes('toulmin')) return SOURCE_REFS.TOULMIN_ARG;
    if (low.includes('weston')) return SOURCE_REFS.WESTON_ARG;
    return SOURCE_REFS.TECNICAS_REDACAO;
  };

  const [floatRect, setFloatRect] = useState<FloatingRect>(() => {
    try {
      const raw = localStorage.getItem(FLOAT_WIN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FloatingRect>;
        if (
          typeof parsed.x === 'number' &&
          typeof parsed.y === 'number' &&
          typeof parsed.width === 'number' &&
          typeof parsed.height === 'number'
        ) {
          return clampFloatingRect(parsed as FloatingRect);
        }
      }
    } catch {
      // ignore
    }
    return getDefaultFloatingRect();
  });

  useEffect(() => {
    if (!expanded) {
      setIsShaded(false);
      return;
    }
    setFloatRect((prev) => clampFloatingRect(prev));
    const onResize = () => setFloatRect((prev) => clampFloatingRect(prev));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [expanded]);

  useEffect(() => {
    try {
      localStorage.setItem(FLOAT_WIN_STORAGE_KEY, JSON.stringify(floatRect));
    } catch {
      // ignore
    }
  }, [floatRect]);

  const startFloatingDrag = (e: React.MouseEvent) => {
    if (!expanded) return;
    if ((e.target as HTMLElement).closest('button, select, input')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = floatRect;
    const onMove = (mv: MouseEvent) => {
      setFloatRect(
        clampFloatingRect({
          ...orig,
          x: orig.x + (mv.clientX - startX),
          y: orig.y + (mv.clientY - startY),
        })
      );
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startFloatingResize = (e: React.MouseEvent) => {
    if (!expanded) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = floatRect;
    const onMove = (mv: MouseEvent) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nextW = Math.max(420, Math.min(vw - orig.x - 12, orig.width + (mv.clientX - startX)));
      const nextH = Math.max(340, Math.min(vh - orig.y - 16, orig.height + (mv.clientY - startY)));
      setFloatRect({ ...orig, width: nextW, height: nextH });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const useWideGrid = expanded && floatRect.width >= 680;

  const [selectedSchemeId, setSelectedSchemeId] = useState<SchemeId>(() =>
    styleIdToSchemeId(activeStyleId)
  );
  const [schemeValues, setSchemeValues] = useState<Record<string, string>>({});

  // Sync manual scheme selector when activeStyleId changes from outside (e.g. 20Q or Ao Vivo)
  useEffect(() => {
    setSelectedSchemeId(styleIdToSchemeId(activeStyleId));
  }, [activeStyleId]);

  const [twentyQAnswers, setTwentyQAnswers] = useState<Record<string, TwentyQAnswer>>({});
  const [twentyQHistory, setTwentyQHistory] = useState<string[]>([]);

  // Brainstorming Workshop persisted state
  const [brainstormTopic, setBrainstormTopic] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(BRAINSTORM_STORAGE_KEY);
      if (raw) return JSON.parse(raw).topic || '';
    } catch {
      // ignore
    }
    return '';
  });
  const [brainstormCards, setBrainstormCards] = useState<BrainstormCard[]>(() => {
    try {
      const raw = localStorage.getItem(BRAINSTORM_STORAGE_KEY);
      if (raw) return JSON.parse(raw).cards || [];
    } catch {
      // ignore
    }
    return [];
  });
  const [ideaOrderMode, setIdeaOrderMode] = useState<'active' | 'auto'>('active');
  const [ideaCategory, setIdeaCategory] = useState<BrainstormCategory>('argumento');
  const [ideaText, setIdeaText] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(
        BRAINSTORM_STORAGE_KEY,
        JSON.stringify({ topic: brainstormTopic, cards: brainstormCards })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [brainstormTopic, brainstormCards]);

  const brainstormSchemeSuggestion = useMemo(
    () => suggestSchemeFromCards(brainstormCards),
    [brainstormCards]
  );

  const effectiveIdeaStyle: WritingStyleId =
    ideaOrderMode === 'auto' && brainstormCards.length > 0
      ? brainstormSchemeSuggestion.schemeId
      : activeStyleId;

  const brainstormPrompts = useMemo(
    () =>
      generateBrainstormPrompts(
        brainstormTopic || currentTitle,
        effectiveIdeaStyle,
        brainstormCards,
        report.issues
      ),
    [brainstormTopic, currentTitle, effectiveIdeaStyle, brainstormCards, report.issues]
  );

  const idealCardOrder = useMemo(
    () =>
      computeIdealCardOrder(
        brainstormCards,
        ideaOrderMode === 'auto' ? undefined : activeStyleId
      ),
    [brainstormCards, ideaOrderMode, activeStyleId]
  );

  // Build map of ideal 1-based position for each card so user sees where misplaced cards fit
  const idealRankById = useMemo(() => {
    const m = new Map<string, number>();
    idealCardOrder.orderedCards.forEach((c, i) => m.set(c.id, i + 1));
    return m;
  }, [idealCardOrder]);

  const selectedScheme = useMemo(
    () => DISSERTATION_SCHEMES.find((s) => s.id === selectedSchemeId) || DISSERTATION_SCHEMES[0],
    [selectedSchemeId]
  );

  const activeStyleMeta = useMemo(
    () => WRITING_STYLES.find((s) => s.id === activeStyleId) || WRITING_STYLES[0],
    [activeStyleId]
  );

  const matchingBrainstormForRole = useMemo(() => {
    const cats = new Set(categoriesForParagraphRole(paragraphCoach.role));
    return idealCardOrder.orderedCards.filter((c) => cats.has(c.category));
  }, [idealCardOrder.orderedCards, paragraphCoach.role]);

  const filteredGroups = useMemo(() => {
    const q = connectorQuery.trim().toLowerCase();
    if (!q) return CONNECTOR_GROUPS;
    return CONNECTOR_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (it) =>
          it.term.toLowerCase().includes(q) ||
          it.meaning.toLowerCase().includes(q) ||
          it.examples.some((ex) => ex.toLowerCase().includes(q)) ||
          it.synonyms.some((s) => s.toLowerCase().includes(q))
      ),
    })).filter((g) => g.items.length > 0);
  }, [connectorQuery]);

  const twentyQResult = useMemo(() => evaluateTwentyQ(twentyQAnswers), [twentyQAnswers]);
  const nextQuestion = useMemo(() => pickNextTwentyQQuestion(twentyQAnswers), [twentyQAnswers]);

  const errorCount = report.issues.filter((i) => i.severity === 'error').length;
  const warnCount = report.issues.filter((i) => i.severity === 'warning').length;
  const totalAlertCount = errorCount + warnCount;
  const doneSteps = paragraphCoach.steps.filter((s) => s.done).length;

  const handleGenerateScheme = (e: React.FormEvent) => {
    e.preventDefault();
    const { title, html } = buildSchemeDraftHtml(selectedSchemeId, schemeValues);
    onStyleChange(selectedSchemeId);
    onApplySchemeHtml(title, html);
  };

  const handleAnswer20Q = (questionId: string, answer: TwentyQAnswer) => {
    setTwentyQAnswers((prev) => ({ ...prev, [questionId]: answer }));
    setTwentyQHistory((prev) => [...prev, questionId]);
  };

  const handleUndo20Q = () => {
    if (twentyQHistory.length === 0) return;
    const lastId = twentyQHistory[twentyQHistory.length - 1];
    setTwentyQHistory((prev) => prev.slice(0, -1));
    setTwentyQAnswers((prev) => {
      const next = { ...prev };
      delete next[lastId];
      return next;
    });
  };

  const handleReset20Q = () => {
    setTwentyQAnswers({});
    setTwentyQHistory([]);
  };

  const handleAddIdeaCard = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = ideaText.trim();
    if (!trimmed) return;
    const newCard: BrainstormCard = {
      id: `idea-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: ideaCategory,
      text: trimmed,
      createdAt: Date.now(),
    };
    setBrainstormCards((prev) => [...prev, newCard]);
    setIdeaText('');
  };

  const handleMoveIdeaCard = (idx: number, dir: -1 | 1) => {
    setBrainstormCards((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleApplyIdealOrder = () => {
    if (!idealCardOrder.changed) return;
    setBrainstormCards(idealCardOrder.orderedCards);
  };

  const handleBuildBrainstormDraft = () => {
    if (brainstormCards.length === 0) return;
    const { title, html, schemeId } = buildDraftFromBrainstorm(
      brainstormTopic || currentTitle,
      brainstormCards,
      effectiveIdeaStyle
    );
    onStyleChange(schemeId);
    onApplySchemeHtml(title, html);
  };

  const handleSendIdeasToSchemeBuilder = () => {
    const targetScheme = idealCardOrder.schemeId;
    const mapped = mapBrainstormCardsToSchemeFields(
      brainstormTopic || currentTitle,
      idealCardOrder.orderedCards,
      targetScheme
    );
    setSelectedSchemeId(targetScheme);
    setSchemeValues(mapped);
    onStyleChange(targetScheme);
    onTabChange('planejar');
    onPlanningSubTabChange('esquemas');
  };

  const handleJumpToRuleInGuia = (ruleRef: string) => {
    const low = ruleRef.toLowerCase();
    let matchTitle: string | null = null;
    if (low.includes('mas') || low.includes('mais')) matchTitle = 'Más / Mas / Mais';
    else if (low.includes('porqu')) matchTitle = 'Por que / Por quê / Porque / Porquê';
    else if (low.includes('mau') || low.includes('mal')) matchTitle = 'Mau / Mal';
    else if (low.includes('pontua') || low.includes('vírgula')) matchTitle = 'Vírgulas e Enumeração';
    else if (low.includes('acentua') || low.includes('ortograf')) matchTitle = 'Acentuação e Ortografia';

    setHighlightedGrammarTitle(matchTitle);
    onTabChange('revisao');
    onReviewSubTabChange('guia');
  };

  const handleJumpToBrainstormCategory = (category: BrainstormCategory, starterHint?: string) => {
    setIdeaCategory(category);
    if (starterHint && !ideaText.trim()) setIdeaText(starterHint);
    onTabChange('planejar');
    onPlanningSubTabChange('ideias');
  };

  return (
    <aside
      aria-label={
        expanded
          ? pick('Janela flutuante do assistente de redação', 'Floating writing assistant window')
          : pick('Assistente inteligente de redação', 'Smart writing assistant')
      }
      className={
        expanded
          ? 'zen-hide fixed z-40 flex flex-col rounded-xl border shadow-2xl overflow-hidden'
          : 'zen-hide flex flex-col border-l shrink-0 overflow-hidden h-full'
      }
      style={
        expanded
          ? {
              left: `${floatRect.x}px`,
              top: `${floatRect.y}px`,
              width: `${floatRect.width}px`,
              height: isShaded ? 'auto' : `${floatRect.height}px`,
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.22), 0 4px 16px rgba(0, 0, 0, 0.12)',
            }
          : {
              width: `${width}px`,
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }
      }
    >
      {/* Floating Non-Blocking Window Title Bar */}
      {expanded && (
        <div
          onMouseDown={startFloatingDrag}
          onDoubleClick={() => setIsShaded((s) => !s)}
          className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 cursor-move select-none"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
          title={pick(
            'Arraste para mover sem interromper a edição · Duplo clique para enrolar/expandir',
            'Drag to move without interrupting editing · Double-click to shade/expand'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <GripHorizontal className="w-4 h-4 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
            <Compass className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-editorial-display text-sm font-semibold text-[var(--text-ink)] truncate">
                  {pick('Assistente Flutuante', 'Floating Assistant')} — {currentTitle || pick('Novo Documento', 'New Document')}
                </h2>
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-muted)] shrink-0">
                  <Lock className="w-2.5 h-2.5 text-[var(--accent-ink)]" aria-hidden="true" />
                  <span>{activeModeDef.shortName}</span>
                </span>
              </div>
              {!isShaded && (
                <p className="text-[10.5px] text-[var(--text-subtle)] truncate">
                  {pick(
                    'Janela livre e não-bloqueante — continue a escrever e clicar no documento normalmente.',
                    'Non-blocking floating window — keep writing and clicking in your document freely.'
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsShaded((s) => !s)}
              title={isShaded ? pick('Expandir conteúdo da janela', 'Expand window content') : pick('Enrolar para barra compacta', 'Shade to compact bar')}
              aria-label={isShaded ? pick('Expandir janela flutuante', 'Expand floating window') : pick('Enrolar janela flutuante', 'Shade floating window')}
              className="px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              {isShaded ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pick('Abrir', 'Expand')}</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pick('Enrolar', 'Shade')}</span>
                </>
              )}
            </button>
            {onToggleExpanded && (
              <button
                type="button"
                onClick={onToggleExpanded}
                title={pick('Encaixar de volta no painel lateral direito', 'Dock back into right sidebar')}
                className="px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pick('Encaixar', 'Dock')}</span>
              </button>
            )}
            {onCloseFloating && (
              <button
                type="button"
                data-enter-editor="true"
                onClick={onCloseFloating}
                title={pick('Fechar janela flutuante', 'Close floating window')}
                aria-label={pick('Fechar janela flutuante do assistente', 'Close floating assistant window')}
                className="p-1 rounded border text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Body hidden cleanly when shaded into title strip */}
      {(!expanded || !isShaded) && (
      <>
      {/* Unified 4-Tab Primary Bar (Plan · Live · Citations & Bibliography · Review & Jury) */}
      <div
        className="grid grid-cols-4 border-b shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
        role="tablist"
        aria-label={pick('Secções do assistente', 'Assistant sections')}
      >
        {(
          [
            {
              id: 'planejar',
              label: t('tabPlan'),
              title: pick('Planejar: Fases, Bússola, Ideias, 20Q e Esquemas', 'Plan: Phases, Compass, Ideas, 20Q & Schemes'),
            },
            {
              id: 'live',
              label: expanded ? pick('Ao Vivo & Argumentar', 'Live & Argue') : t('tabLive'),
              title: pick('Ao Vivo: Coach de parágrafo, Argumentar, Conectivos & Fichas', 'Live: Paragraph Coach, Argue, Connectors & Notes'),
            },
            {
              id: 'citacoes',
              label: expanded ? pick('Citações & Bibliografia', 'Citations & Bibliography') : t('tabCitations'),
              title: pick('Citações, Bibliografia & Fichamento Zettelkasten', 'Citations, Bibliography & Zettelkasten Notes'),
            },
            {
              id: 'revisao',
              label:
                totalAlertCount > 0
                  ? `${expanded ? pick('Revisão & Banca', 'Review & Jury') : t('tabReviewJury')} (${totalAlertCount})`
                  : expanded
                  ? pick('Revisão & Banca', 'Review & Jury')
                  : t('tabReviewJury'),
              title: pick('Revisão, Normas, EQUATOR, Banca & Guia de Redação', 'Review, Standards, EQUATOR, Jury & Writing Guide'),
            },
          ] as { id: AssistantTab; label: string; title: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            title={tab.title}
            aria-selected={activeTab === tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`py-2 text-[11px] font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap px-1 truncate ${
              activeTab === tab.id
                ? 'border-[var(--accent-ink)] text-[var(--text-ink)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Persistent Unified Context Strip (Connects Style, Ideas, Cohesion, and Active Scheme) */}
      <div
        className="px-3 py-1.5 border-b text-[10.5px] flex items-center justify-between gap-2 shrink-0"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="min-w-0 truncate text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--text-ink)]">
            {activeStyleMeta.label.split('—')[0].trim()}
          </span>
          <span className="mx-1.5 text-[var(--text-subtle)]">·</span>
          <span className="font-code">{report.themeEval.keywordCoveragePct}% {pick('coesão', 'cohesion')}</span>
          {brainstormCards.length > 0 && (
            <>
              <span className="mx-1.5 text-[var(--text-subtle)]">·</span>
              <span>{brainstormCards.length} {pick('ideias', 'ideas')}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {report.detectedScheme.confidence === 'alta' &&
            report.detectedScheme.id !== styleIdToSchemeId(activeStyleId) && (
              <button
                type="button"
                onClick={() => onStyleChange(report.detectedScheme.id)}
                className="text-[10px] font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                title={pick(`Sincronizar guia com o esquema detetado (${report.detectedScheme.label})`, `Sync coach with detected scheme (${report.detectedScheme.label})`)}
              >
                {pick('Sincronizar estilo', 'Sync style')}
              </button>
            )}
          {!expanded && onToggleExpanded && (
            <button
              type="button"
              onClick={onToggleExpanded}
              title={pick('Expandir janela grande do assistente', 'Expand floating assistant window')}
              aria-label={pick('Expandir janela grande do assistente', 'Expand floating assistant window')}
              className="px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              <span>{pick('Janela grande', 'Pop-out')}</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: PLANEJAR (Ideias + Motor 20Q + Oficina de Esquemas) */}
      {activeTab === 'planejar' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Sub-tabs inside Planejar */}
          <div
            className="px-3 pt-2.5 pb-2 border-b shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div
              className={
                expanded
                  ? 'grid grid-cols-5 p-0.5 rounded-md border text-[10.5px]'
                  : 'flex flex-wrap gap-0.5 p-0.5 rounded-md border text-[10.5px]'
              }
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
              role="tablist"
              aria-label={pick('Ferramentas de planeamento', 'Planning tools')}
            >
              <button
                type="button"
                role="tab"
                aria-selected={planningSubTab === 'fases'}
                onClick={() => onPlanningSubTabChange('fases')}
                className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  expanded ? '' : 'flex-1 min-w-[68px]'
                } ${
                  planningSubTab === 'fases'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <ListOrdered className="w-3 h-3 shrink-0" />
                <span>{t('subPhaseGuide')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={planningSubTab === 'bussola'}
                onClick={() => onPlanningSubTabChange('bussola')}
                className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  expanded ? '' : 'flex-1 min-w-[68px]'
                } ${
                  planningSubTab === 'bussola'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Compass className="w-3 h-3 shrink-0" />
                <span>{t('subCompass')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={planningSubTab === 'ideias'}
                onClick={() => onPlanningSubTabChange('ideias')}
                className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  expanded ? '' : 'flex-1 min-w-[68px]'
                } ${
                  planningSubTab === 'ideias'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Lightbulb className="w-3 h-3 shrink-0" />
                <span>{t('subIdeas')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={planningSubTab === '20q'}
                onClick={() => onPlanningSubTabChange('20q')}
                className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  expanded ? '' : 'flex-1 min-w-[54px]'
                } ${
                  planningSubTab === '20q'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <BrainCircuit className="w-3 h-3 shrink-0" />
                <span>{t('sub20q')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={planningSubTab === 'esquemas'}
                onClick={() => onPlanningSubTabChange('esquemas')}
                className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  expanded ? '' : 'flex-1 min-w-[74px]'
                } ${
                  planningSubTab === 'esquemas'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Layers className="w-3 h-3 shrink-0" />
                <span>{t('subSchemes')}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
            <div className={expanded ? 'max-w-5xl mx-auto w-full space-y-5' : 'space-y-3.5'}>
              {planningSubTab === 'fases' && (
                <PhaseFlowPanel
                  config={projectConfig}
                  headings={headings}
                  paragraphs={paragraphs}
                  precedingHeading={precedingHeading}
                  expanded={expanded}
                  onInsertHtml={onInsertHtml}
                  onJumpToCompass={() => onPlanningSubTabChange('bussola')}
                />
              )}

              {planningSubTab === 'bussola' && (
                <CompassMethodPanel
                  config={projectConfig}
                  activeProfile={activeProfile}
                  currentTitle={currentTitle}
                  headings={headings}
                  paragraphs={paragraphs}
                  expanded={expanded}
                  onChangeConfig={onChangeProjectConfig}
                  onApplySkeletonHtml={onApplySchemeHtml}
                  onInsertHtml={onInsertHtml}
                />
              )}

              {/* SUB-TAB 1A: IDEIAS (Brainstorming + Ordem Ideal de Apresentação) */}
              {planningSubTab === 'ideias' && (
                <div className={useWideGrid ? 'grid grid-cols-2 gap-5 items-start' : 'space-y-3.5'}>
                  <div className="space-y-3.5">
                    <section className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="brainstormTopicInput"
                          className="text-[11px] font-semibold text-[var(--text-subtle)] flex items-center gap-1"
                        >
                          <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
                          <span>{pick('Tema ou assunto a explorar', 'Topic or subject to explore')}</span>
                        </label>
                        {currentTitle && (
                          <button
                            type="button"
                            onClick={() => setBrainstormTopic(currentTitle)}
                            className="text-[10.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                          >
                            {pick('Usar título atual', 'Use current title')}
                          </button>
                        )}
                      </div>
                      <input
                        id="brainstormTopicInput"
                        type="text"
                        value={brainstormTopic}
                        onChange={(e) => setBrainstormTopic(e.target.value)}
                        placeholder={pick('Ex.: Os desafios da mobilidade urbana', 'E.g.: The challenges of urban mobility')}
                        className="w-full px-2.5 py-1.5 rounded border text-xs"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-ink)',
                        }}
                      />
                    </section>

                    {/* Sequencing Strategy Selector */}
                    <section
                      className="p-2.5 rounded border space-y-1.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--text-ink)] flex items-center gap-1.5">
                          <ListOrdered className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
                          <span>{pick('Ordem ideal de apresentação', 'Ideal presentation order')}</span>
                        </span>
                        <select
                          aria-label={pick('Critério de ordenação das sugestões', 'Suggestion ordering criterion')}
                          value={ideaOrderMode}
                          onChange={(e) => setIdeaOrderMode(e.target.value as 'active' | 'auto')}
                          className="px-2 py-0.5 rounded border text-[10.5px] cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-paper)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-ink)',
                          }}
                        >
                          <option value="active">{pick('Seguir estilo ativo', 'Follow active style')}</option>
                          <option value="auto">{pick('Inferir pelos cartões', 'Infer from cards')}</option>
                        </select>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                        {idealCardOrder.rationale}
                      </p>
                    </section>

                    {/* Ordered Guided Provocation Angles */}
                    <section className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
                          {pick(
                            `Sugestões na ordem recomendada (1º ao ${brainstormPrompts.length}º)`,
                            `Suggestions in recommended order (1 to ${brainstormPrompts.length})`
                          )}
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {brainstormPrompts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setIdeaCategory(p.category);
                              setIdeaText(p.starter);
                            }}
                            className="w-full text-left p-2.5 rounded border hover:border-[var(--accent-ink)] transition-colors cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: p.fromDiagnostic
                                ? 'var(--warn-ink)'
                                : 'var(--border-hairline)',
                            }}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[var(--accent-ink)]">
                                <span className="font-code mr-1.5 text-[var(--text-ink)]">
                                  {uiLocale === 'en' ? `#${p.orderIndex}` : `${p.orderIndex}º`}
                                </span>
                                {p.label}
                              </span>
                              <span className="text-[10px] font-code text-[var(--text-subtle)] shrink-0">
                                {BRAINSTORM_CATEGORY_META[p.category].badge}
                                {p.covered ? pick(' · ✓ No mural', ' · ✓ On board') : ''}
                              </span>
                            </div>
                            {p.fromDiagnostic && (
                              <div className="text-[10px] font-semibold text-[var(--warn-ink)] mt-0.5">
                                {pick('Recomendado pela Revisão do texto atual', 'Recommended by current text Review')}
                              </div>
                            )}
                            <p className="text-[11px] text-[var(--text-ink)] mt-0.5 leading-snug">
                              {p.question}
                            </p>
                            <p className="text-[10.5px] text-[var(--text-subtle)] mt-1 leading-snug">
                              {pick('Porquê nesta posição:', 'Why in this position:')} {p.orderRationale}
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>

                  <div className="space-y-3.5">
                    {/* Quick Idea Card Composer */}
                <form
                  onSubmit={handleAddIdeaCard}
                  className="p-2.5 rounded-md border space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="ideaCategorySelect"
                      className="text-[11px] font-semibold text-[var(--text-ink)]"
                    >
                      {pick('Novo cartão de ideia', 'New idea card')}
                    </label>
                    <select
                      id="ideaCategorySelect"
                      value={ideaCategory}
                      onChange={(e) => setIdeaCategory(e.target.value as BrainstormCategory)}
                      className="px-2 py-1 rounded border text-[11px] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-paper)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-ink)',
                      }}
                    >
                      {(Object.keys(BRAINSTORM_CATEGORY_META) as BrainstormCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {BRAINSTORM_CATEGORY_META[cat].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    id="ideaTextInput"
                    rows={2}
                    value={ideaText}
                    onChange={(e) => setIdeaText(e.target.value)}
                    placeholder={pick('Registe uma tese, razão, causa, facto público ou contraponto…', 'Record a thesis, reason, cause, public fact, or counterpoint…')}
                    className="w-full px-2.5 py-1.5 rounded border text-xs resize-y"
                    style={{
                      backgroundColor: 'var(--bg-paper)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!ideaText.trim()}
                    className="w-full py-1.5 px-3 rounded text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{pick('Adicionar cartão ao mural', 'Add card to board')}</span>
                  </button>
                </form>

                {/* Collected Idea Cards + Ideal Sequence Optimizer */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
                      {pick('Mural de ideias', 'Idea board')} ({brainstormCards.length})
                    </h4>
                    {brainstormCards.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBrainstormCards([])}
                        className="text-[10.5px] text-[var(--danger-ink)] hover:underline cursor-pointer"
                      >
                        {pick('Limpar mural', 'Clear board')}
                      </button>
                    )}
                  </div>

                  {brainstormCards.length === 0 ? (
                    <p
                      className="text-[11px] text-[var(--text-subtle)] p-2.5 rounded border border-dashed"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {pick(
                        'Clique numa sugestão ordenada acima ou escreva ideias para organizar a sequência do artigo antes de redigir.',
                        'Click an ordered suggestion above or write ideas to organize the article sequence before drafting.'
                      )}
                    </p>
                  ) : (
                    <>
                      {/* Ideal Presentation Order Sequence Summary */}
                      {idealCardOrder.sequenceSteps.length > 0 && (
                        <div
                          className="p-2.5 rounded border space-y-1.5 text-[11px]"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: idealCardOrder.changed
                              ? 'var(--accent-ink)'
                              : 'var(--border-hairline)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-ink)]">
                              {pick('Sequência sugerida', 'Suggested sequence')} ({idealCardOrder.schemeTitle.split('(')[0].trim()})
                            </span>
                            {!idealCardOrder.changed && (
                              <span className="font-code text-[10px] text-[var(--ok-ink)]">
                                {pick('✓ Ordem ideal', '✓ Ideal order')}
                              </span>
                            )}
                          </div>
                          <div className="text-[var(--text-muted)] leading-relaxed font-medium">
                            {idealCardOrder.sequenceSteps
                              .map((st, idx) => `${idx + 1}. ${st.label}${st.count > 1 ? ` (${st.count})` : ''}`)
                              .join(' → ')}
                          </div>
                          {idealCardOrder.changed && (
                            <button
                              type="button"
                              onClick={handleApplyIdealOrder}
                              className="mt-1 w-full py-1.5 px-2.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--accent-soft)]"
                              style={{
                                borderColor: 'var(--accent-ink)',
                                color: 'var(--accent-ink)',
                              }}
                            >
                              <ListOrdered className="w-3.5 h-3.5" />
                              <span>{pick('Aplicar ordem ideal ao mural', 'Apply ideal order to board')}</span>
                            </button>
                          )}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {brainstormCards.map((card, idx) => {
                          const idealPos = idealRankById.get(card.id) ?? idx + 1;
                          const isOutOfOrder = idealPos !== idx + 1;
                          return (
                            <div
                              key={card.id}
                              className="p-2.5 rounded border text-xs space-y-1"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-hairline)',
                              }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-[10.5px] font-semibold text-[var(--accent-ink)]">
                                  <span className="font-code text-[var(--text-subtle)] mr-1.5">
                                    #{idx + 1}
                                  </span>
                                  <span>{BRAINSTORM_CATEGORY_META[card.category].badge}</span>
                                  {isOutOfOrder && (
                                    <span className="ml-1.5 font-normal text-[var(--warn-ink)]">
                                      {pick(`· ideal ${idealPos}º`, `· ideal #${idealPos}`)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveIdeaCard(idx, -1)}
                                    aria-label={pick('Mover ideia para cima', 'Move idea up')}
                                    className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === brainstormCards.length - 1}
                                    onClick={() => handleMoveIdeaCard(idx, 1)}
                                    aria-label={pick('Mover ideia para baixo', 'Move idea down')}
                                    className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBrainstormCards((prev) =>
                                        prev.filter((c) => c.id !== card.id)
                                      )
                                    }
                                    aria-label={pick('Remover cartão de ideia', 'Remove idea card')}
                                    className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-[11.5px] text-[var(--text-ink)] leading-snug">
                                {card.text}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      <div
                        className="p-2.5 rounded border space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                          {brainstormSchemeSuggestion.reason}
                        </p>
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={handleBuildBrainstormDraft}
                            className="w-full py-2 px-3 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
                          >
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{pick('Gerar rascunho na ordem ideal', 'Generate draft in ideal order')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSendIdeasToSchemeBuilder}
                            className="w-full py-1.5 px-3 rounded border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
                            style={{
                              borderColor: 'var(--border-strong)',
                              color: 'var(--text-ink)',
                            }}
                          >
                            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{pick('Preencher Oficina de Esquemas', 'Fill Outlines Workshop')}</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </section>
                  </div>
                </div>
              )}

            {/* SUB-TAB 1B: MOTOR 20Q */}
            {planningSubTab === '20q' && (
              <div className={useWideGrid ? 'grid grid-cols-2 gap-5 items-start' : 'space-y-3'}>
                <div
                  className="p-3 rounded-md border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-code text-[10.5px] font-semibold text-[var(--accent-ink)]">
                      {pick('MOTOR 20Q · PERGUNTA', '20Q ENGINE · QUESTION')} {twentyQResult.answeredCount + (nextQuestion ? 1 : 0)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {twentyQHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={handleUndo20Q}
                          className="text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                        >
                          {pick('Voltar', 'Back')}
                        </button>
                      )}
                      {twentyQResult.answeredCount > 0 && (
                        <button
                          type="button"
                          onClick={handleReset20Q}
                          className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                          title={pick('Reiniciar questionário 20Q', 'Restart 20Q questionnaire')}
                          aria-label={pick('Reiniciar questionário 20Q', 'Restart 20Q questionnaire')}
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {nextQuestion ? (
                    <>
                      <h4 className="text-xs font-semibold text-[var(--text-ink)] leading-snug">
                        {nextQuestion.text}
                      </h4>
                      <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                        {nextQuestion.hint}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        {(
                          [
                            { ans: 'sim', label: pick('Sim', 'Yes') },
                            { ans: 'parcial', label: pick('Parcialmente', 'Partially') },
                            { ans: 'nao', label: pick('Não', 'No') },
                            { ans: 'incerto', label: pick('Não sei', 'Not sure') },
                          ] as { ans: TwentyQAnswer; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.ans}
                            type="button"
                            onClick={() => handleAnswer20Q(nextQuestion.id, opt.ans)}
                            className="py-1.5 px-2.5 rounded border text-xs font-medium hover:bg-[var(--accent-soft)] hover:border-[var(--accent-ink)] hover:text-[var(--accent-ink)] cursor-pointer transition-colors"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-ink)',
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs space-y-1.5">
                      <p className="font-semibold text-[var(--ok-ink)]">
                        {pick('Diagnóstico 20Q concluído!', '20Q Diagnosis complete!')}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {pick(
                          'A estrutura mais indicada está em 1º lugar abaixo. Ative-a no Ao Vivo, abra na Oficina ou gere a estrutura no editor.',
                          'The best-matched structure is ranked #1 below. Activate it in Live Coach, open it in the Workshop, or generate the outline in the editor.'
                        )}
                      </p>
                    </div>
                  )}
                </div>

                {/* Ranked Candidates */}
                <div className="space-y-2">
                  <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
                    {pick('Estruturas mais indicadas (14 modelos disponíveis)', 'Best-matched structures (14 models available)')}
                  </h4>
                  {twentyQResult.candidates.slice(0, 3).map((cand, idx) => (
                    <div
                      key={cand.id}
                      className="p-2.5 rounded border space-y-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: idx === 0 ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--text-ink)]">
                            {idx + 1}. {cand.title}
                          </div>
                          <div className="text-[10.5px] text-[var(--text-subtle)]">
                            {cand.subtitle}
                          </div>
                        </div>
                        <span className="font-code text-[11px] font-semibold text-[var(--accent-ink)] shrink-0">
                          {cand.probability}%
                        </span>
                      </div>

                      <div
                        className="w-full h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-canvas)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(6, cand.probability)}%`,
                            backgroundColor: 'var(--accent-ink)',
                          }}
                        />
                      </div>

                      <p className="text-[11px] text-[var(--text-muted)] leading-snug">{cand.why}</p>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onApplyTwentyQTarget(cand.id, 'style')}
                          className="px-2 py-1 rounded border text-[11px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                        >
                          {pick('Ativar guia ao vivo', 'Activate live guide')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onStyleChange(cand.id);
                            setSelectedSchemeId(cand.id);
                            onPlanningSubTabChange('esquemas');
                          }}
                          className="px-2 py-1 rounded border text-[11px] font-medium cursor-pointer hover:bg-[var(--bg-surface)]"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                        >
                          {pick('Editar na Oficina', 'Edit in Workshop')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onApplyTwentyQTarget(cand.id, 'draft')}
                          className="px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer hover:opacity-90"
                          style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
                        >
                          {pick('Gerar estrutura', 'Generate structure')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SUB-TAB 1C: OFICINA DOS 14 ESQUEMAS */}
            {planningSubTab === 'esquemas' && (
              <div className={useWideGrid ? 'grid grid-cols-2 gap-5 items-start' : 'space-y-3.5'}>
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="schemeSelector"
                      className="block text-[11px] font-semibold text-[var(--text-subtle)] mb-1"
                    >
                      {pick('Escolha o esquema estrutural (14 modelos):', 'Choose structural outline (14 models):')}
                    </label>
                    <select
                      id="schemeSelector"
                      value={selectedSchemeId}
                      onChange={(e) => {
                        const nextId = e.target.value as SchemeId;
                        setSelectedSchemeId(nextId);
                        setSchemeValues({});
                        onStyleChange(nextId);
                      }}
                      className="w-full px-2.5 py-1.5 rounded border text-xs cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-ink)',
                      }}
                    >
                      {DISSERTATION_SCHEMES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.number} — {s.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div
                    className="p-3 rounded border space-y-2 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="text-[11px] font-medium text-[var(--accent-ink)]">
                      {selectedScheme.chapter}
                    </div>
                    <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                      {selectedScheme.whenToUse}
                    </p>
                    <ul
                      className="space-y-1 pt-1 border-t text-[11px] text-[var(--text-ink)]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {selectedScheme.structure.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <Layers className="w-3 h-3 mt-0.5 text-[var(--text-subtle)] shrink-0" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-3">
                  {brainstormCards.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSchemeValues(
                          mapBrainstormCardsToSchemeFields(
                            brainstormTopic || currentTitle,
                            idealCardOrder.orderedCards,
                            selectedSchemeId
                          )
                        )
                      }
                      className="w-full py-1.5 px-2.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {pick(
                          `Importar ideias do mural (${brainstormCards.length}) para os campos`,
                          `Import board ideas (${brainstormCards.length}) into fields`
                        )}
                      </span>
                    </button>
                  )}

                  <form onSubmit={handleGenerateScheme} className="space-y-2.5">
                    {selectedScheme.fields.map((field) => (
                      <div key={field.key}>
                        <label
                          htmlFor={`scheme-${field.key}`}
                          className="block text-[11px] font-medium text-[var(--text-ink)] mb-1"
                        >
                          {field.label}
                        </label>
                        <textarea
                          id={`scheme-${field.key}`}
                          rows={field.key === 'title' ? 1 : 2}
                          value={schemeValues[field.key] || ''}
                          onChange={(e) =>
                            setSchemeValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={field.placeholder}
                          className="w-full px-2.5 py-1.5 rounded border text-xs resize-y"
                          style={{
                            backgroundColor: 'var(--bg-paper)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-ink)',
                          }}
                        />
                      </div>
                    ))}

                    <button
                      type="submit"
                      className="w-full py-2 px-3 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--accent-ink)',
                        color: '#FFFFFF',
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{pick('Gerar rascunho estruturado no editor', 'Generate structured draft in editor')}</span>
                    </button>
                  </form>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AO VIVO (Coach + Argumentar + Conectivos 64 + Fichas Zettelkasten rápidas) */}
      {activeTab === 'live' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className="px-3 pt-2.5 pb-2 border-b shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div
              className="grid grid-cols-3 p-0.5 rounded-md border text-[11px]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
              role="tablist"
              aria-label={pick('Ferramentas ao vivo', 'Live writing tools')}
            >
              <button
                type="button"
                role="tab"
                aria-selected={liveSubTab === 'coach'}
                onClick={() => onLiveSubTabChange('coach')}
                className={`py-1.5 px-1.5 rounded font-semibold cursor-pointer transition-colors truncate ${
                  liveSubTab === 'coach'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {pick('Coach', 'Coach')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={liveSubTab === 'argumentar'}
                onClick={() => onLiveSubTabChange('argumentar')}
                className={`py-1.5 px-1.5 rounded font-semibold cursor-pointer transition-colors truncate ${
                  liveSubTab === 'argumentar'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {t('tabArgue')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={liveSubTab === 'conectivos'}
                onClick={() => onLiveSubTabChange('conectivos')}
                className={`py-1.5 px-1.5 rounded font-semibold cursor-pointer transition-colors truncate ${
                  liveSubTab === 'conectivos'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {pick('Conectivos (64)', 'Connectors (64)')}
              </button>
            </div>
          </div>

          {liveSubTab === 'coach' && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
              {/* Style selector + 20Q bridge */}
              <section className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="liveStyleSelect"
                className="text-[11px] font-semibold text-[var(--text-subtle)]"
              >
                {pick('Estilo orientador ao vivo', 'Live coaching style')}
              </label>
              <button
                type="button"
                onClick={() => {
                  onTabChange('planejar');
                  onPlanningSubTabChange('20q');
                }}
                className="text-[10.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
              >
                {pick('Descobrir via 20Q', 'Discover via 20Q')}
              </button>
            </div>
            <select
              id="liveStyleSelect"
              value={activeStyleId}
              onChange={(e) => onStyleChange(e.target.value as WritingStyleId)}
              className="w-full px-2.5 py-1.5 rounded border text-xs cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              {WRITING_STYLES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </section>

          {/* Active Paragraph Role & Next Move */}
          <section
            className="p-3 rounded-md border space-y-1.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
                {paragraphCoach.roleLabel}
              </span>
              <span className="font-code text-[10.5px] text-[var(--text-subtle)] shrink-0">
                {paragraphCoach.wordCount} {pick('pal.', 'words')} · {doneSteps}/{paragraphCoach.steps.length} {pick('passos', 'steps')}
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--text-ink)] leading-relaxed font-medium">
              {paragraphCoach.nextMoveSummary}
            </p>
          </section>

          {/* Contextual Bridge: Matching Brainstorm Cards for Active Paragraph */}
          {matchingBrainstormForRole.length > 0 && (
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
                  {pick('Do seu mural de ideias para este bloco', 'From your idea board for this block')}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('planejar');
                    onPlanningSubTabChange('ideias');
                  }}
                  className="text-[10.5px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                >
                  {pick('Editar ideias', 'Edit ideas')}
                </button>
              </div>
              <div className="space-y-1">
                {matchingBrainstormForRole.slice(0, 3).map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onInsertConnector(card.text)}
                    className="w-full text-left p-2 rounded border hover:border-[var(--accent-ink)] transition-colors cursor-pointer flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    title={pick('Inserir ideia no cursor', 'Insert idea at cursor')}
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold text-[var(--accent-ink)] block">
                        {BRAINSTORM_CATEGORY_META[card.category].badge}
                      </span>
                      <span className="text-[11px] text-[var(--text-ink)] line-clamp-2">
                        {card.text}
                      </span>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Real-time Connector & Path Suggester with inline (i) detail expansion */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
                {pick('Sugestor de conectivos no cursor', 'Connector suggester at cursor')}
              </h4>
              <button
                type="button"
                onClick={() => onLiveSubTabChange('conectivos')}
                className="text-[10.5px] text-[var(--accent-ink)] hover:underline cursor-pointer"
              >
                {pick('Ver todos (64)', 'View all (64)')}
              </button>
            </div>
            <div className="space-y-1.5">
              {paragraphCoach.suggestions.map((sug) => {
                const infoMatch = findConnectorDetails(sug.connector);
                const isExpanded = liveExpandedConnectorId === sug.id;
                return (
                  <div
                    key={sug.id}
                    className="rounded border transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: isExpanded ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="p-2.5 flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onInsertConnector(sug.connector)}
                        className="flex-1 min-w-0 text-left cursor-pointer group"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--accent-ink)] group-hover:underline">
                            “{sug.connector.trim()}”
                          </span>
                          <span className="text-[10px] font-medium text-[var(--text-subtle)] shrink-0">
                            {sug.pathLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {sug.why}
                        </p>
                        {sug.exampleSnippet && (
                          <p className="mt-1.5 text-[11px] font-editorial-prose italic text-[var(--text-ink)] leading-snug">
                            <span className="not-italic font-sans font-semibold text-[10px] text-[var(--text-subtle)] mr-1">
                              {pick('Ex.:', 'E.g.:')}
                            </span>
                            “{sug.exampleSnippet}”
                          </p>
                        )}
                      </button>

                      <div className="flex flex-col items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onInsertConnector(sug.connector)}
                          aria-label={`${pick('Inserir', 'Insert')} ${sug.connector.trim()}`}
                          title={pick('Inserir no cursor', 'Insert at cursor')}
                          className="p-1 rounded text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        {infoMatch && (
                          <button
                            type="button"
                            onClick={() =>
                              setLiveExpandedConnectorId(isExpanded ? null : sug.id)
                            }
                            aria-label={pick(
                              `Significado, exemplos e sinónimos de ${sug.connector.trim()}`,
                              `Meaning, examples, and synonyms for ${sug.connector.trim()}`
                            )}
                            title={pick('Significado, exemplos e sinónimos', 'Meaning, examples, and synonyms')}
                            className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && infoMatch && (
                      <div
                        className="px-2.5 pb-2.5 pt-2 border-t text-[11px] space-y-1"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          backgroundColor: 'var(--bg-canvas)',
                        }}
                      >
                        <div>
                          <span className="font-semibold text-[var(--text-ink)]">
                            {pick('Significado:', 'Meaning:')}{' '}
                          </span>
                          <span className="text-[var(--text-muted)]">{infoMatch.meaning}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--text-ink)]">
                            {pick('Sinónimos:', 'Synonyms:')}{' '}
                          </span>
                          <span className="text-[var(--text-muted)]">
                            {infoMatch.synonyms.join(' · ')}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Paragraph Step-by-Step Checklist */}
          <section className="space-y-1.5">
            <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
              {pick('Passos para construir este parágrafo', 'Steps to build this paragraph')}
            </h4>
            <div className="space-y-1.5">
              {paragraphCoach.steps.map((step) => (
                <div
                  key={step.id}
                  className="p-2.5 rounded border text-xs space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: step.done ? 'var(--ok-ink)' : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start gap-2">
                    {step.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[var(--text-ink)] leading-snug">
                        {step.label}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                        {step.hint}
                      </p>
                      {!step.done && step.insertSample && (
                        <button
                          type="button"
                          onClick={() => onInsertConnector(step.insertSample!)}
                          className="mt-1.5 px-2 py-0.5 rounded border text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)]"
                          style={{
                            borderColor: 'var(--accent-ink)',
                            color: 'var(--accent-ink)',
                          }}
                        >
                          <Plus className="w-3 h-3" />
                          <span>{pick('Inserir arranque sugerido', 'Insert suggested starter')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Active Paragraph Warnings / Errors to Avoid */}
          {paragraphCoach.warnings.length > 0 && (
            <section className="space-y-1.5">
              <h4 className="text-[11px] font-semibold text-[var(--danger-ink)]">
                {pick('Atenção neste parágrafo', 'Watch out in this paragraph')}
              </h4>
              <div className="space-y-1.5">
                {paragraphCoach.warnings.map((w) => {
                  const whyKey = `coach-${w.id}`;
                  const showWhy = Boolean(expandedWhyIds[whyKey]);
                  return (
                  <div
                    key={w.id}
                    className="p-2.5 rounded border text-xs space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--warn-ink)',
                    }}
                  >
                    <div className="font-semibold text-[var(--text-ink)]">{w.title}</div>
                    <p className="text-[11px] text-[var(--text-muted)]">{w.detail}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {w.fixAction && (
                        <button
                          type="button"
                          onClick={() => onApplyQuickFix(w.fixAction!.find, w.fixAction!.replace)}
                          className="px-2 py-0.5 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-ink)',
                          }}
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>{w.fixAction.label}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleWhy(whyKey)}
                        aria-expanded={showWhy}
                        className="px-1.5 py-0.5 rounded border text-[10.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('Porquê?', 'Why?')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJumpToRuleInGuia(w.ruleRef)}
                        className="text-[10.5px] text-[var(--text-subtle)] hover:text-[var(--accent-ink)] hover:underline cursor-pointer"
                      >
                        {pick('Ver regra →', 'View rule →')}
                      </button>
                    </div>
                    {showWhy && (
                      <div
                        className="p-2 rounded border text-[10.5px] space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="font-semibold text-[var(--text-ink)]">
                          {pick('Fundamento:', 'Rationale:')} {w.ruleRef}
                        </div>
                        <div className="text-[10px] text-[var(--text-subtle)]">
                          <SourceTag
                            src={resolveIssueSourceRef(w.ruleRef)}
                            prefix={pick('Fonte: ', 'Source: ')}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Quick Zettelkasten Notes Bridge inside Ao Vivo */}
          {readingNotes.length > 0 && (
            <section className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[11px] font-semibold text-[var(--text-subtle)] flex items-center gap-1">
                  <GitFork className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
                  <span>{pick('Fichas Zettelkasten ao lado', 'Zettelkasten Notes at Hand')}</span>
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('citacoes');
                    onCitationsSubTabChange?.('fichamento');
                  }}
                  className="text-[10.5px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                >
                  {pick('Abrir rede →', 'Open network →')}
                </button>
              </div>
              <div className="space-y-1">
                {readingNotes.slice(0, 3).map((note) => {
                  const connected = getConnectedNotes(readingNotes, note.id);
                  const ref = citations.find((c) => c.citeKey === note.citeKey);
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() =>
                        onInsertHtml(
                          buildZettelSynthesisHtml({
                            note,
                            connectedNotes: connected,
                            citationRef: ref,
                            style: projectConfig.citationStyle,
                          })
                        )
                      }
                      className="w-full text-left p-2 rounded border hover:border-[var(--accent-ink)] transition-colors cursor-pointer flex items-start justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                      title={pick('Inserir ficha com citação no cursor', 'Insert note with citation at cursor')}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-[var(--accent-ink)] flex items-center gap-1">
                          {note.zettelCode && <span className="font-code">{note.zettelCode}</span>}
                          <span>@{note.citeKey}</span>
                          {connected.length > 0 && (
                            <span className="text-[var(--text-subtle)]">
                              · {connected.length} ↔
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[var(--text-ink)] line-clamp-2">
                          {note.title ? `${note.title} — ` : ''}
                          {note.quoteText}
                        </span>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <LiveCoachAcademicBlock
            config={projectConfig}
            currentTitle={currentTitle}
            currentWordCount={currentWordCount}
            headings={headings}
            paragraphs={paragraphs}
            precedingHeading={precedingHeading}
            activeParagraphText={activeParagraphText}
            onInsertTextOrHtml={onInsertHtml}
            onOpenPhaseGuide={() => {
              onTabChange('planejar');
              onPlanningSubTabChange('fases');
            }}
            onOpenArgueTab={() => onLiveSubTabChange('argumentar')}
          />
            </div>
          )}

          {liveSubTab === 'argumentar' && (
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
              <ArgumentationPanel
                activeParagraphText={activeParagraphText}
                precedingHeading={precedingHeading}
                headings={headings}
                expanded={expanded}
                onInsertHtml={onInsertHtml}
                onInsertConnector={onInsertConnector}
              />
            </div>
          )}

          {liveSubTab === 'conectivos' && (
            <ConnectorsReferencePanel
              query={connectorQuery}
              onQueryChange={setConnectorQuery}
              filteredGroups={filteredGroups}
              activeInfo={activeInfo}
              onSelectInfo={setActiveInfo}
              onInsertConnector={onInsertConnector}
            />
          )}
        </div>
      )}

      {/* TAB 3: CITAÇÕES & FICHAMENTO ZETTELKASTEN */}
      {activeTab === 'citacoes' && (
        <div className="flex-1 overflow-y-auto p-3.5">
          <CitationsNotesPanel
            docHtml={docHtml}
            citations={citations}
            citationStyle={projectConfig.citationStyle}
            readingNotes={readingNotes}
            initialSubTab={citationsSubTab}
            onChangeStyle={(style) =>
              onChangeProjectConfig((p) => ({ ...p, citationStyle: style }))
            }
            onOpenCitationModal={onOpenCitationModal}
            onInsertCitation={onInsertCitation}
            onUpdateCitation={onUpdateCitation}
            onEditCitation={onEditCitation}
            onDeleteCitation={onDeleteCitation}
            onDeduplicateCitations={onDeduplicateCitations}
            onInsertHtml={onInsertHtml}
            onAddNote={onAddReadingNote}
            onUpdateNote={onUpdateReadingNote}
            onLinkNotes={onLinkReadingNotes}
            onUnlinkNotes={onUnlinkReadingNotes}
            onDeleteNote={onDeleteReadingNote}
          />
        </div>
      )}

      {/* TAB 4: REVISÃO & BANCA (+ GUIA & GRAMÁTICA) */}
      {activeTab === 'revisao' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className="px-3 pt-2.5 pb-2 border-b shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div
              className="grid grid-cols-2 p-0.5 rounded-md border text-[11px]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
              role="tablist"
              aria-label={pick('Ferramentas de revisão e guia', 'Review and writing guide tools')}
            >
              <button
                type="button"
                role="tab"
                aria-selected={reviewSubTab === 'revisao'}
                onClick={() => onReviewSubTabChange('revisao')}
                className={`py-1.5 px-2 rounded font-semibold cursor-pointer transition-colors ${
                  reviewSubTab === 'revisao'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {pick('Revisão & Banca', 'Review & Jury')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reviewSubTab === 'guia'}
                onClick={() => onReviewSubTabChange('guia')}
                className={`py-1.5 px-2 rounded font-semibold cursor-pointer transition-colors ${
                  reviewSubTab === 'guia'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {pick('Guia & Gramática', 'Guide & Grammar')}
              </button>
            </div>
          </div>

          {reviewSubTab === 'guia' ? (
            <div className="flex-1 overflow-y-auto p-3.5">
              <WritingGuidePanel highlightedGrammarTitle={highlightedGrammarTitle} />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              <ReviewJuryPanel
                config={projectConfig}
                activeProfile={activeProfile}
                currentTitle={currentTitle}
                docHtml={docHtml}
                outline={outline}
                analysis={report}
                citations={citations}
                checkedIds={checkedChecklistIds}
                checklistSectionLinks={checklistSectionLinks}
                onToggleCheck={onToggleChecklistItem}
                onSetSectionLink={onSetChecklistSectionLink}
                onBulkSetSectionLinks={onBulkSetChecklistLinks}
                onJumpToParagraph={onJumpToParagraph}
                onJumpToOutlineIndex={onJumpToOutlineIndex}
                onInsertPrismaDiagram={onInsertPrismaDiagram}
                onChangeConfig={onChangeProjectConfig}
              />
          <section
            className="p-3 rounded-md border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-[var(--text-subtle)]">
                  {pick('Esquema identificado · Confiança', 'Detected outline · Confidence')} {report.detectedScheme.confidence}
                </div>
                <h3 className="text-xs font-semibold text-[var(--text-ink)] mt-0.5">
                  {report.detectedScheme.label}
                </h3>
              </div>
              <Compass className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
            </div>
            <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">
              {report.detectedScheme.reason}
            </p>
            {report.detectedScheme.id !== styleIdToSchemeId(activeStyleId) && (
              <button
                type="button"
                onClick={() => onStyleChange(report.detectedScheme.id)}
                className="text-[11px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                <span>{pick('Ativar este estilo no Ao Vivo e Ideias', 'Activate this style in Live Coach & Ideas')}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
            <div
              className="pt-2 border-t grid grid-cols-2 gap-2 text-[11px]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div>
                <span className="text-[var(--text-subtle)] block">{pick('Coesão ao Tema', 'Theme Cohesion')}</span>
                <span className="font-code font-medium text-[var(--text-ink)]">
                  {report.themeEval.keywordCoveragePct}%
                </span>
              </div>
              <div>
                <span className="text-[var(--text-subtle)] block">{pick('Pessoa gramatical', 'Grammatical person')}</span>
                <span className="font-code font-medium text-[var(--text-ink)]">
                  {report.personVoice.firstPluralCount} plural · {report.personVoice.firstSingularCount} sing.
                </span>
              </div>
            </div>
          </section>

          <section className="space-y-1.5">
            <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
              {pick('Título vs. Tema (Cap. VII)', 'Title vs. Theme (Ch. VII)')}
            </h4>
            <div
              className="p-2.5 rounded border text-[11.5px] space-y-1"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-1.5 font-medium text-[var(--text-ink)]">
                {report.titleEval.hasVerbWarning || !report.titleEval.hasTitle ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)] shrink-0" />
                )}
                <span>{report.titleEval.message}</span>
              </div>
              <p className="text-[var(--text-muted)]">{report.themeEval.message}</p>
              <p className="font-code text-[10.5px] text-[var(--text-subtle)]">
                {report.structureEval.summary}
              </p>
            </div>
          </section>

          <section className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <h4 className="text-[11px] font-semibold text-[var(--text-subtle)] whitespace-nowrap">
                {pick('Revisão Cap. XIV & Gramática', 'Review Ch. XIV & Grammar')}
              </h4>
              <span className="font-code text-[10.5px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                {errorCount} {pick('crítico(s)', 'critical')} · {warnCount} {pick('alerta(s)', 'warning(s)')}
              </span>
            </div>

            {report.issues.length === 0 ? (
              <div
                className="p-3 rounded border text-xs flex items-start gap-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <CheckCircle2 className="w-4 h-4 text-[var(--ok-ink)] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-ink)]">
                    {pick('Texto alinhado às Técnicas de Redação', 'Text aligned with Composition Standards')}
                  </p>
                  <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                    {pick(
                      'Sem desvios de registo, 1ª pessoa do singular ou erros gramaticais críticos detetados.',
                      'No register shifts, 1st-person singular, or critical grammar issues detected.'
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {report.issues.map((issue) => {
                  const isUnilateral = /absolutos|contraponto|counterpoint/i.test(issue.title);
                  const isGrammar = issue.category === 'gramatica';
                  const whyKey = `rev-${issue.id}`;
                  const showWhy = Boolean(expandedWhyIds[whyKey]);
                  return (
                    <article
                      key={issue.id}
                      className="p-2.5 rounded border text-xs space-y-1.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-start gap-1.5">
                        {issue.severity === 'error' ? (
                          <AlertCircle
                            className="w-3.5 h-3.5 text-[var(--danger-ink)] shrink-0 mt-0.5"
                            aria-label={pick('Crítico', 'Critical')}
                          />
                        ) : issue.severity === 'warning' ? (
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-[var(--warn-ink)] shrink-0 mt-0.5"
                            aria-label={pick('Alerta', 'Warning')}
                          />
                        ) : (
                          <Info
                            className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5"
                            aria-label={pick('Sugestão', 'Suggestion')}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] text-[var(--text-subtle)]">
                            {issue.ruleRef}
                          </div>
                          <h5 className="font-semibold text-[var(--text-ink)] leading-snug">
                            {issue.title}
                          </h5>
                        </div>
                      </div>

                      <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                        {issue.detail}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {typeof issue.paragraphIndex === 'number' && (
                          <button
                            type="button"
                            onClick={() => onJumpToParagraph(issue.paragraphIndex!)}
                            className="px-2 py-0.5 rounded border text-[11px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            {pick(`Ir ao parágrafo ${issue.paragraphIndex + 1}`, `Go to paragraph ${issue.paragraphIndex + 1}`)}
                          </button>
                        )}

                        {issue.fixAction && (
                          <button
                            type="button"
                            onClick={() =>
                              onApplyQuickFix(issue.fixAction!.find, issue.fixAction!.replace)
                            }
                            className="px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-ink)',
                            }}
                          >
                            <Wand2 className="w-3 h-3" aria-hidden="true" />
                            <span>{issue.fixAction.label}</span>
                          </button>
                        )}

                        {isUnilateral && (
                          <button
                            type="button"
                            onClick={() =>
                              handleJumpToBrainstormCategory(
                                'contraponto',
                                pick(
                                  'Por outro lado, importa ponderar limitações e outros ângulos antes de concluir.',
                                  'On the other hand, it is worth weighing limitations and alternative angles before concluding.'
                                )
                              )
                            }
                            className="px-2 py-0.5 rounded border text-[11px] font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                            style={{ borderColor: 'var(--accent-ink)' }}
                          >
                            {pick('Gerar contraponto em Ideias →', 'Generate counterpoint in Ideas →')}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleWhy(whyKey)}
                          aria-expanded={showWhy}
                          className="px-1.5 py-0.5 rounded border text-[10.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {pick('Porquê?', 'Why?')}
                        </button>

                        {isGrammar && (
                          <button
                            type="button"
                            onClick={() => handleJumpToRuleInGuia(issue.ruleRef)}
                            className="text-[10.5px] text-[var(--text-subtle)] hover:text-[var(--accent-ink)] hover:underline cursor-pointer"
                          >
                            {pick('Ver regra no Guia →', 'View rule in Guide →')}
                          </button>
                        )}
                      </div>

                      {showWhy && (
                        <div
                          className="p-2 rounded border text-[10.5px] space-y-1"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div className="font-semibold text-[var(--text-ink)]">
                            {pick('Critério:', 'Criterion:')} {issue.ruleRef}
                          </div>
                          {issue.excerpt && (
                            <p className="text-[var(--text-muted)] italic">
                              {pick('Trecho sinalizado:', 'Flagged excerpt:')} “{issue.excerpt}”
                            </p>
                          )}
                          <div className="text-[10px] text-[var(--text-subtle)]">
                            <SourceTag
                              src={resolveIssueSourceRef(issue.ruleRef)}
                              prefix={pick('Fonte: ', 'Source: ')}
                            />
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {report.repetitions.length > 0 && (
            <section className="space-y-1.5">
              <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
                {pick('Radar de Repetições & Sinónimos (Cap. XIV)', 'Repetition & Synonym Radar (Ch. XIV)')}
              </h4>
              <div
                className="p-2.5 rounded border divide-y text-xs"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {report.repetitions.map((rep) => (
                  <div
                    key={rep.word}
                    className="py-1.5 first:pt-0 last:pb-0"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[var(--text-ink)]">{rep.word}</span>
                      <span className="font-code text-[11px] text-[var(--warn-ink)]">
                        {rep.count}x
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {pick('Sinónimos:', 'Synonyms:')} {rep.synonyms.join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
            </div>
          )}
        </div>
      )}
      </>
      )}

      {/* Resize grip handle for floating expanded mode */}
      {expanded && !isShaded && (
        <div
          onMouseDown={startFloatingResize}
          title={pick('Arraste para redimensionar a janela', 'Drag to resize window')}
          aria-label={pick('Redimensionar janela flutuante', 'Resize floating window')}
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-[var(--text-subtle)] hover:text-[var(--accent-ink)]"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </aside>
  );
};
