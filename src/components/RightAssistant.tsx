import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
  Minimize2,
  Plus,
  Wand2,
  X,
} from 'lucide-react';
import { DEFAULT_WORK_MODES, PHASE_WRITING_FLOWS, SOURCE_REFS } from '../data/academicCatalog';
import {
  CONNECTOR_GROUPS,
  DISSERTATION_SCHEMES,
  WRITING_STYLES,
} from '../data/editorialData';
import type {
  AssistantExperienceLevel,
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
import { detectActiveAcademicPhase } from '../utils/academicEngine';
import { buildZettelSynthesisHtml, getConnectedNotes } from '../utils/zettelkasten';
import { ArgumentationPanel } from './assistant/ArgumentationPanel';
import { BrainstormPanel } from './assistant/BrainstormPanel';
import { CitationsNotesPanel, type CitationsSubTab } from './assistant/CitationsNotesPanel';
import { CompassMethodPanel } from './assistant/CompassMethodPanel';
import { ConnectorsReferencePanel } from './assistant/ConnectorsReferencePanel';
import { LiveCoachAcademicBlock } from './assistant/LiveCoachAcademicBlock';
import { ModePedagogyCard } from './assistant/ModePedagogyCard';
import { PhaseFlowPanel } from './assistant/PhaseFlowPanel';
import { MentorNextStepCard } from './assistant/MentorNextStepCard';
import { ReviewDiagnosticsBlock } from './assistant/ReviewDiagnosticsBlock';
import { ReviewJuryPanel } from './assistant/ReviewJuryPanel';
import { SchemesWorkshopPanel } from './assistant/SchemesWorkshopPanel';
import { TwentyQPanel } from './assistant/TwentyQPanel';
import { WritingGuidePanel } from './assistant/WritingGuidePanel';
import { SourceTag } from './SourceTag';
import { useUiLocale } from '../contexts/UiLocaleContext';
import { getLocalizedWorkMode } from '../utils/i18n';
import {
  buildBrainstormFromCompass,
  evaluateMentorNextStep,
  evaluateSectionCitationStatus,
  mapCompassToSchemeFields,
  rankRelevantReadingNotes,
  resolveVisiblePlanningTabs,
  type CompassFocusField,
  type MentorJurySubTab,
  type MentorNextStep,
} from '../utils/mentorEngine';
import {
  loadAssistantExperienceLevel,
  loadScopedBrainstorm,
  loadScopedDismissedAlerts,
  loadScopedMiniGuideChecks,
  loadScopedPhaseMoves,
  loadScopedPredatoryChecks,
  loadScopedProjectMemory,
  loadScopedSchemeValues,
  loadScopedSessionContinuity,
  loadScopedTwentyQ,
  loadScopedVoiceOverride,
  loadScopedWritingPhase,
  saveAssistantExperienceLevel,
  saveScopedBrainstorm,
  saveScopedDismissedAlerts,
  saveScopedPredatoryChecks,
  saveScopedProjectMemory,
  saveScopedSchemeValues,
  saveScopedSessionContinuity,
  saveScopedTwentyQ,
  saveScopedVoiceOverride,
  saveScopedWritingPhase,
  type DismissedAlertReason,
  type ScopedProjectMemoryState,
  type ScopedSessionContinuityState,
  type SectionMaturityLevel,
  type SessionActionKind,
  type SessionCheckpoint,
} from '../utils/assistantStorage';
import {
  resolveAcademicProfileDefaults,
  runCalibratedStyleChecks,
  runPreDeliveryAudit,
  type VoiceOverride,
  type WritingPhase,
} from '../utils/onda1Audit';
import {
  buildProjectMemorySnapshot,
  getSectionMaturityLabel,
  normalizeSectionMemoryKey,
} from '../utils/projectMemory';
import { evaluateCrossReasoning, type CrossInsight } from '../utils/crossReasoning';
import {
  appendSessionAction,
  buildSessionResumeSummary,
  classifyWritingRhythm,
  type RhythmCoachShortcut,
  type SessionResumeSummary,
  type WritingRhythmSignal,
} from '../utils/sessionContinuity';
import { PreDeliveryShieldCard } from './assistant/PreDeliveryShieldCard';
import { ProjectMemoryCard } from './assistant/ProjectMemoryCard';
import { SessionResumeBanner } from './assistant/SessionResumeBanner';
import { resolveDefaultExperienceLevel } from '../utils/mentorValidators';
import { TopicSetupCard } from './assistant/TopicSetupCard';

export type AssistantTab = 'planejar' | 'live' | 'citacoes' | 'revisao';
export type PlanningSubTab = 'fases' | 'bussola' | 'ideias' | '20q' | 'esquemas';
export type LiveSubTab = 'coach' | 'argumentar' | 'conectivos';
export type ReviewSubTab = 'revisao' | 'guia';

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
  scopeKey?: string;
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
  onUpdateDocumentTitle?: (title: string) => void;
  onJumpToParagraph: (paragraphIndex: number) => void;
  onJumpToOutlineIndex: (indexInParent: number) => void;
  onApplyQuickFix: (find: string, replace: string) => void;
  onInsertConnector: (term: string) => void;
  onInsertHtml: (html: string) => void;
  onApplySchemeHtml: (title: string, html: string) => void;
  onApplyTwentyQTarget: (targetId: TwentyQTargetId, mode: 'style' | 'draft') => void;
  onOpenCitationModal: () => void;
  onOpenCitationRulesModal?: () => void;
  allCitationStyles?: import('../types/editor').CitationStylePreset[];
  citationRulesRevision?: number;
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
  hasEvolutionBackup?: boolean;
  onOpenEvolveModal?: () => void;
  onRestoreOriginalProposal?: () => void;
}

function categoriesForParagraphRole(role: ParagraphRole): BrainstormCategory[] {
  if (role === 'introducao' || role === 'titulo') return ['tese'];
  if (role === 'conclusao') return ['conclusao'];
  return ['argumento', 'causa', 'evidencia', 'consequencia', 'contraponto'];
}

export const RightAssistant: React.FC<RightAssistantProps> = ({
  scopeKey = 'standalone',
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
  onUpdateDocumentTitle,
  onJumpToParagraph,
  onJumpToOutlineIndex,
  onApplyQuickFix,
  onInsertConnector,
  onInsertHtml,
  onApplySchemeHtml,
  onApplyTwentyQTarget,
  onOpenCitationModal,
  onOpenCitationRulesModal,
  allCitationStyles,
  citationRulesRevision = 0,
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
  hasEvolutionBackup = false,
  onOpenEvolveModal,
  onRestoreOriginalProposal,
}) => {
  const { uiLocale, pick, t } = useUiLocale();
  const activeModeDef = useMemo(() => {
    const raw = DEFAULT_WORK_MODES.find((m) => m.id === projectConfig.mode) || DEFAULT_WORK_MODES[0];
    return { ...raw, ...getLocalizedWorkMode(uiLocale, raw.id, raw) };
  }, [projectConfig.mode, uiLocale]);
  const isAcademicMode = activeModeDef.isAcademic;
  const visiblePlanningTabs = useMemo(
    () => resolveVisiblePlanningTabs(isAcademicMode),
    [isAcademicMode]
  );

  useEffect(() => {
    if (!isAcademicMode && (planningSubTab === 'fases' || planningSubTab === 'bussola')) {
      onPlanningSubTabChange('ideias');
    }
  }, [isAcademicMode, planningSubTab, onPlanningSubTabChange]);
  const [connectorQuery, setConnectorQuery] = useState('');
  const [activeInfo, setActiveInfo] = useState<ConnectorItem | null>(null);
  const [liveExpandedConnectorId, setLiveExpandedConnectorId] = useState<string | null>(null);
  const [highlightedGrammarTitle, setHighlightedGrammarTitle] = useState<string | null>(null);
  const [expandedWhyIds, setExpandedWhyIds] = useState<Record<string, boolean>>({});
  const [isShaded, setIsShaded] = useState(false);
  const [experienceLevel, setExperienceLevel] = useState<AssistantExperienceLevel>(() =>
    resolveDefaultExperienceLevel({ storedPreference: loadAssistantExperienceLevel() })
  );
  const [writingPhase, setWritingPhase] = useState<WritingPhase>(() =>
    loadScopedWritingPhase(scopeKey)
  );
  const [voiceOverride, setVoiceOverride] = useState<VoiceOverride>(() =>
    loadScopedVoiceOverride(scopeKey)
  );
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, boolean>>(() =>
    loadScopedDismissedAlerts(scopeKey)
  );
  const [projectMemoryState, setProjectMemoryState] = useState<ScopedProjectMemoryState>(() =>
    loadScopedProjectMemory(scopeKey)
  );
  const [sessionState, setSessionState] = useState<ScopedSessionContinuityState>(() =>
    loadScopedSessionContinuity(scopeKey)
  );
  const [resumeDismissedInView, setResumeDismissedInView] = useState(false);
  const [requestedCoachAction, setRequestedCoachAction] = useState<{
    section: RhythmCoachShortcut;
    signal: number;
  } | null>(null);
  const previousCheckpointRef = useRef<SessionCheckpoint | null>(
    sessionState.lastCheckpoint
  );
  const [predatoryChecks, setPredatoryChecks] = useState<Record<string, boolean>>(() =>
    loadScopedPredatoryChecks(scopeKey)
  );

  // Adaptive writing rhythm state (100% local & lightweight)
  const [rhythmTick, setRhythmTick] = useState(() => Date.now());
  const [lastDocChangeAt, setLastDocChangeAt] = useState(0);
  const [wordsAddedRecently, setWordsAddedRecently] = useState(0);
  const [paragraphEditCount, setParagraphEditCount] = useState(0);
  const editHistoryRef = useRef<{ ts: number; delta: number; headingKey: string }[]>([]);
  const prevDocHtmlRef = useRef(docHtml);
  const prevWordCountRef = useRef(currentWordCount);
  const prevHeadingKeyRef = useRef(
    precedingHeading ? normalizeSectionMemoryKey(precedingHeading) : ''
  );

  const recordSessionAction = (
    kind: SessionActionKind,
    label: string,
    sectionHeading?: string
  ) => {
    setSessionState((prev) => {
      const next: ScopedSessionContinuityState = {
        ...prev,
        recentActions: appendSessionAction(prev.recentActions, {
          kind,
          label,
          sectionHeading,
          timestamp: Date.now(),
        }),
      };
      saveScopedSessionContinuity(scopeKey, next);
      return next;
    });
  };

  const handleChangeExperienceLevel = (next: AssistantExperienceLevel) => {
    setExperienceLevel(next);
    saveAssistantExperienceLevel(next);
  };

  const handleChangeWritingPhase = (next: WritingPhase) => {
    setWritingPhase(next);
    saveScopedWritingPhase(scopeKey, next);
  };

  const handleChangeVoiceOverride = (next: VoiceOverride) => {
    setVoiceOverride(next);
    saveScopedVoiceOverride(scopeKey, next);
  };

  const handleDismissAlert = (
    id: string,
    reason: DismissedAlertReason = 'intencional',
    title?: string
  ) => {
    setDismissedAlerts((prev) => {
      const next = { ...prev, [id]: true };
      saveScopedDismissedAlerts(scopeKey, next);
      return next;
    });
    const now = Date.now();
    const resolvedTitle =
      title?.trim() || id.replace(/^(diagnostic|calibrated|shield|insight):/, '');
    setProjectMemoryState((prev) => {
      const next: ScopedProjectMemoryState = {
        ...prev,
        dismissedMeta: {
          ...prev.dismissedMeta,
          [id]: {
            id,
            reason,
            title: resolvedTitle,
            dismissedAt: now,
          },
        },
        updatedAt: now,
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
    recordSessionAction('alert-dismissed', resolvedTitle, precedingHeading || undefined);
  };

  const handleRestoreAlert = (id: string) => {
    const rawId = id.replace(/^(diagnostic|calibrated|shield|insight):/, '');
    const keysToRemove = new Set([
      id,
      rawId,
      `diagnostic:${rawId}`,
      `calibrated:${rawId}`,
      `shield:${rawId}`,
      `insight:${rawId}`,
    ]);
    setDismissedAlerts((prev) => {
      const next: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!keysToRemove.has(k) && v) next[k] = true;
      }
      saveScopedDismissedAlerts(scopeKey, next);
      return next;
    });
    setProjectMemoryState((prev) => {
      const nextMeta = { ...prev.dismissedMeta };
      for (const k of keysToRemove) {
        delete nextMeta[k];
      }
      const next: ScopedProjectMemoryState = {
        ...prev,
        dismissedMeta: nextMeta,
        updatedAt: Date.now(),
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
    recordSessionAction('alert-restored', rawId, precedingHeading || undefined);
  };

  const handleRestoreAllAlerts = () => {
    setDismissedAlerts({});
    saveScopedDismissedAlerts(scopeKey, {});
    setProjectMemoryState((prev) => {
      const next: ScopedProjectMemoryState = {
        ...prev,
        dismissedMeta: {},
        updatedAt: Date.now(),
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
  };

  const handleSetSectionMaturity = (
    sectionKey: string,
    level: SectionMaturityLevel | null
  ) => {
    setProjectMemoryState((prev) => {
      const nextOverrides = { ...prev.sectionMaturityOverrides };
      if (level === null) {
        delete nextOverrides[sectionKey];
      } else {
        nextOverrides[sectionKey] = level;
      }
      const next: ScopedProjectMemoryState = {
        ...prev,
        sectionMaturityOverrides: nextOverrides,
        updatedAt: Date.now(),
      };
      saveScopedProjectMemory(scopeKey, next);
      return next;
    });
    recordSessionAction(
      'section-maturity',
      level
        ? `${sectionKey} → ${getSectionMaturityLabel(level, uiLocale)}`
        : `${sectionKey} → Auto`,
      sectionKey
    );
  };

  const handleTogglePredatoryCheck = (id: string) => {
    setPredatoryChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveScopedPredatoryChecks(scopeKey, next);
      return next;
    });
  };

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

  const initialSchemeState = useMemo(
    () => loadScopedSchemeValues(scopeKey, styleIdToSchemeId(activeStyleId)),
    [scopeKey]
  );
  const [selectedSchemeId, setSelectedSchemeId] = useState<SchemeId>(
    () => (initialSchemeState.schemeId as SchemeId) || styleIdToSchemeId(activeStyleId)
  );
  const [schemeValues, setSchemeValues] = useState<Record<string, string>>(
    initialSchemeState.values
  );
  const [showAdvancedPlanning, setShowAdvancedPlanning] = useState(false);

  // Sync manual scheme selector when activeStyleId changes from outside (e.g. 20Q or Ao Vivo)
  useEffect(() => {
    setSelectedSchemeId(styleIdToSchemeId(activeStyleId));
  }, [activeStyleId]);

  useEffect(() => {
    if (
      planningSubTab === 'ideias' ||
      planningSubTab === '20q' ||
      planningSubTab === 'esquemas'
    ) {
      setShowAdvancedPlanning(true);
    }
  }, [planningSubTab]);

  const initialTwentyQ = useMemo(() => loadScopedTwentyQ(scopeKey), [scopeKey]);
  const [twentyQAnswers, setTwentyQAnswers] = useState<Record<string, TwentyQAnswer>>(
    initialTwentyQ.answers
  );
  const [twentyQHistory, setTwentyQHistory] = useState<string[]>(initialTwentyQ.history);

  // Brainstorming Workshop persisted state (scoped by project/standalone)
  const initialBrainstorm = useMemo(() => loadScopedBrainstorm(scopeKey), [scopeKey]);
  const [brainstormTopic, setBrainstormTopic] = useState<string>(initialBrainstorm.topic);
  const [brainstormCards, setBrainstormCards] = useState<BrainstormCard[]>(initialBrainstorm.cards);
  const [ideaOrderMode, setIdeaOrderMode] = useState<'active' | 'auto'>('active');
  const [ideaCategory, setIdeaCategory] = useState<BrainstormCategory>('argumento');
  const [ideaText, setIdeaText] = useState('');
  const [compassFocusTarget, setCompassFocusTarget] = useState<{
    field: CompassFocusField;
    signal: number;
  } | null>(null);
  const [requestedJurySub, setRequestedJurySub] = useState<{
    sub: MentorJurySubTab;
    signal: number;
  } | null>(null);

  const prevScopeRef = useRef(scopeKey);
  const hydratedBrainstormScopeRef = useRef(scopeKey);
  const hydratedTwentyQScopeRef = useRef(scopeKey);
  const hydratedSchemeScopeRef = useRef(scopeKey);

  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      const nextBrainstorm = loadScopedBrainstorm(scopeKey);
      const nextTwentyQ = loadScopedTwentyQ(scopeKey);
      const nextScheme = loadScopedSchemeValues(scopeKey, styleIdToSchemeId(activeStyleId));
      setBrainstormTopic(nextBrainstorm.topic);
      setBrainstormCards(nextBrainstorm.cards);
      setTwentyQAnswers(nextTwentyQ.answers);
      setTwentyQHistory(nextTwentyQ.history);
      setSelectedSchemeId(nextScheme.schemeId as SchemeId);
      setSchemeValues(nextScheme.values);
      setWritingPhase(loadScopedWritingPhase(scopeKey));
      setVoiceOverride(loadScopedVoiceOverride(scopeKey));
      setDismissedAlerts(loadScopedDismissedAlerts(scopeKey));
      setProjectMemoryState(loadScopedProjectMemory(scopeKey));
      const nextSession = loadScopedSessionContinuity(scopeKey);
      setSessionState(nextSession);
      previousCheckpointRef.current = nextSession.lastCheckpoint;
      setResumeDismissedInView(false);
      setLastDocChangeAt(0);
      setWordsAddedRecently(0);
      setParagraphEditCount(0);
      editHistoryRef.current = [];
      prevDocHtmlRef.current = docHtml;
      prevWordCountRef.current = currentWordCount;
      setPredatoryChecks(loadScopedPredatoryChecks(scopeKey));
    }
  }, [scopeKey, activeStyleId]);

  const prevModeRef = useRef(projectConfig.mode);
  useEffect(() => {
    if (prevModeRef.current !== projectConfig.mode) {
      prevModeRef.current = projectConfig.mode;
      const nextSession = loadScopedSessionContinuity(scopeKey);
      setSessionState(nextSession);
    }
  }, [projectConfig.mode, scopeKey]);

  useEffect(() => {
    if (hydratedBrainstormScopeRef.current !== scopeKey) {
      hydratedBrainstormScopeRef.current = scopeKey;
      return;
    }
    saveScopedBrainstorm(scopeKey, { topic: brainstormTopic, cards: brainstormCards });
  }, [scopeKey, brainstormTopic, brainstormCards]);

  useEffect(() => {
    if (hydratedTwentyQScopeRef.current !== scopeKey) {
      hydratedTwentyQScopeRef.current = scopeKey;
      return;
    }
    saveScopedTwentyQ(scopeKey, { answers: twentyQAnswers, history: twentyQHistory });
  }, [scopeKey, twentyQAnswers, twentyQHistory]);

  useEffect(() => {
    if (hydratedSchemeScopeRef.current !== scopeKey) {
      hydratedSchemeScopeRef.current = scopeKey;
      return;
    }
    saveScopedSchemeValues(scopeKey, { schemeId: selectedSchemeId, values: schemeValues });
  }, [scopeKey, selectedSchemeId, schemeValues]);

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

  const academicProfile = useMemo(
    () => resolveAcademicProfileDefaults(projectConfig.mode, voiceOverride),
    [projectConfig.mode, voiceOverride]
  );

  const preDeliveryReport = useMemo(
    () =>
      runPreDeliveryAudit({
        docHtml,
        library: citations,
        modeId: projectConfig.mode,
        predatoryChecks,
        locale: uiLocale,
      }),
    [docHtml, citations, projectConfig.mode, predatoryChecks, uiLocale]
  );

  const calibratedDismissedLookup = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const [key, val] of Object.entries(dismissedAlerts)) {
      if (!val) continue;
      map[key] = true;
      if (key.startsWith('calibrated:')) {
        map[key.slice('calibrated:'.length)] = true;
      }
    }
    return map;
  }, [dismissedAlerts]);

  const calibratedAlerts = useMemo(
    () =>
      runCalibratedStyleChecks({
        title: currentTitle,
        objective: projectConfig.compass?.generalObjective || '',
        paragraphs,
        headings,
        modeId: projectConfig.mode,
        voiceOverride,
        dismissedIds: calibratedDismissedLookup,
        locale: uiLocale,
      }),
    [
      currentTitle,
      projectConfig.compass?.generalObjective,
      paragraphs,
      headings,
      projectConfig.mode,
      voiceOverride,
      calibratedDismissedLookup,
      uiLocale,
    ]
  );

  const projectMemorySnapshot = useMemo(
    () =>
      buildProjectMemorySnapshot({
        scopeKey,
        projectConfig,
        docHtml,
        outline,
        citations,
        readingNotes,
        brainstormCards,
        twentyQAnsweredCount: Object.keys(twentyQAnswers).length,
        phaseMoves: loadScopedPhaseMoves(scopeKey),
        miniGuideChecks: loadScopedMiniGuideChecks(scopeKey),
        report,
        calibratedAlerts,
        preDeliveryReport,
        dismissedFlags: dismissedAlerts,
        memoryState: projectMemoryState,
        locale: uiLocale,
      }),
    [
      scopeKey,
      projectConfig,
      docHtml,
      outline,
      citations,
      readingNotes,
      brainstormCards,
      twentyQAnswers,
      activeTab,
      planningSubTab,
      reviewSubTab,
      report,
      calibratedAlerts,
      preDeliveryReport,
      dismissedAlerts,
      projectMemoryState,
      uiLocale,
    ]
  );

  const crossReasoningReport = useMemo(
    () =>
      evaluateCrossReasoning({
        snapshot: projectMemorySnapshot,
        projectConfig,
        isAcademicMode,
        docHtml,
        precedingHeading,
        citations,
        readingNotes,
        brainstormCards,
        dismissedFlags: dismissedAlerts,
        locale: uiLocale,
      }),
    [
      projectMemorySnapshot,
      projectConfig,
      isAcademicMode,
      docHtml,
      precedingHeading,
      citations,
      readingNotes,
      brainstormCards,
      dismissedAlerts,
      uiLocale,
    ]
  );

  const dismissedCount = projectMemorySnapshot.dismissedCount;

  // Track local editing bursts & repeated paragraph revisions for adaptive rhythm
  useEffect(() => {
    const headingKey = precedingHeading ? normalizeSectionMemoryKey(precedingHeading) : '';
    if (prevDocHtmlRef.current === docHtml) {
      if (prevHeadingKeyRef.current !== headingKey) {
        prevHeadingKeyRef.current = headingKey;
        setParagraphEditCount(0);
      }
      return;
    }

    const now = Date.now();
    const wordDelta = currentWordCount - prevWordCountRef.current;
    prevDocHtmlRef.current = docHtml;
    prevWordCountRef.current = currentWordCount;
    prevHeadingKeyRef.current = headingKey;

    const cutoff = now - 90_000;
    const pruned = editHistoryRef.current.filter((item) => item.ts >= cutoff);
    pruned.push({ ts: now, delta: wordDelta, headingKey });
    editHistoryRef.current = pruned;

    const netAdded = pruned.reduce((sum, item) => sum + Math.max(0, item.delta), 0);
    const sectionEdits = pruned.filter((item) => item.headingKey === headingKey).length;

    setLastDocChangeAt(now);
    setWordsAddedRecently(netAdded);
    setParagraphEditCount(sectionEdits);
    setRhythmTick(now);
  }, [docHtml, currentWordCount, precedingHeading]);

  // Lightweight 10s tick only while the user recently edited (for idle/flow decay)
  useEffect(() => {
    if (!lastDocChangeAt) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setRhythmTick(now);
      if (now - lastDocChangeAt > 90_000) {
        const cutoff = now - 90_000;
        const pruned = editHistoryRef.current.filter((item) => item.ts >= cutoff);
        editHistoryRef.current = pruned;
        setWordsAddedRecently(
          pruned.reduce((sum, item) => sum + Math.max(0, item.delta), 0)
        );
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, [lastDocChangeAt]);

  // Save session checkpoint debounced so reloads and returns remember the exact state
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const currentKey = precedingHeading ? normalizeSectionMemoryKey(precedingHeading) : '';
      const activeSection = currentKey
        ? projectMemorySnapshot.sections.find(
            (s) => s.key === currentKey || normalizeSectionMemoryKey(s.heading) === currentKey
          ) || null
        : null;

      const nextCheckpoint: SessionCheckpoint = {
        wordCount: currentWordCount,
        sectionsReadyCount: projectMemorySnapshot.sectionsReadyCount,
        sectionsTotalCount: projectMemorySnapshot.sectionsTotalCount,
        citedCount: projectMemorySnapshot.sources.citedReferencesCount,
        activeAlertsCount: projectMemorySnapshot.activeAlerts.length,
        lastSectionHeading: precedingHeading || activeSection?.heading || '',
        lastOutlineIndex: activeSection?.outlineIndex ?? null,
        lastTab: activeTab,
        lastUpdatedAt: Date.now(),
      };

      setSessionState((prev) => {
        const next: ScopedSessionContinuityState = {
          ...prev,
          lastCheckpoint: nextCheckpoint,
          totalSessions: Math.max(1, prev.totalSessions || 1),
        };
        saveScopedSessionContinuity(scopeKey, next);
        return next;
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    scopeKey,
    currentWordCount,
    precedingHeading,
    activeTab,
    projectMemorySnapshot.sections,
    projectMemorySnapshot.sectionsReadyCount,
    projectMemorySnapshot.sectionsTotalCount,
    projectMemorySnapshot.sources.citedReferencesCount,
    projectMemorySnapshot.activeAlerts.length,
  ]);

  const activeSectionEntry = useMemo(() => {
    if (!precedingHeading) return null;
    const key = normalizeSectionMemoryKey(precedingHeading);
    return (
      projectMemorySnapshot.sections.find(
        (s) => s.key === key || normalizeSectionMemoryKey(s.heading) === key
      ) || null
    );
  }, [precedingHeading, projectMemorySnapshot.sections]);

  const isCurrentReferencesSection = useMemo(() => {
    const folded = (precedingHeading || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return /\b(referencias|bibliografia|references|works cited)\b/.test(folded);
  }, [precedingHeading]);

  const writingRhythm = useMemo(
    () =>
      classifyWritingRhythm({
        now: rhythmTick,
        lastDocChangeAt,
        wordsAddedRecently,
        paragraphEditCount,
        activeParagraphWordCount: activeParagraphText
          .trim()
          .split(/\s+/)
          .filter(Boolean).length,
        precedingHeading,
        currentSectionWordCount: activeSectionEntry ? activeSectionEntry.wordCount : null,
        isAcademicMode,
        isReferencesSection: isCurrentReferencesSection,
        locale: uiLocale,
      }),
    [
      rhythmTick,
      lastDocChangeAt,
      wordsAddedRecently,
      paragraphEditCount,
      activeParagraphText,
      precedingHeading,
      activeSectionEntry,
      isAcademicMode,
      isCurrentReferencesSection,
      uiLocale,
    ]
  );

  const errorCount = projectMemorySnapshot.activeAlerts.filter(
    (a) => a.source === 'diagnostic' && a.severity === 'error'
  ).length;
  const warnCount = projectMemorySnapshot.activeAlerts.filter(
    (a) => a.source === 'diagnostic' && a.severity === 'warning'
  ).length;
  const totalAlertCount = writingPhase === 'draft' ? 0 : errorCount + warnCount;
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

  const hasCompassData = Boolean(
    isAcademicMode &&
      (projectConfig.compass.problem.trim() ||
        projectConfig.compass.researchQuestion.trim() ||
        projectConfig.compass.hypothesis.trim() ||
        projectConfig.compass.generalObjective.trim() ||
        projectConfig.compass.specificObjectives.length > 0)
  );

  const handleImportCompassToBrainstorm = () => {
    const { topic, cardsToAdd } = buildBrainstormFromCompass(
      projectConfig.compass,
      brainstormCards,
      uiLocale
    );
    if (topic && !brainstormTopic.trim()) setBrainstormTopic(topic);
    if (cardsToAdd.length > 0) {
      setBrainstormCards((prev) => [...prev, ...cardsToAdd]);
    }
  };

  const handleImportCompassToScheme = () => {
    setSchemeValues(
      mapCompassToSchemeFields(
        projectConfig.compass,
        selectedSchemeId,
        brainstormTopic || currentTitle
      )
    );
  };

  const activeAcademicPhaseLabel = useMemo(() => {
    if (!isAcademicMode) return '';
    const phaseId = detectActiveAcademicPhase(precedingHeading, headings);
    return PHASE_WRITING_FLOWS.find((p) => p.id === phaseId)?.shortTitle || '';
  }, [isAcademicMode, precedingHeading, headings]);

  const rankedReadingNotes = useMemo(
    () =>
      rankRelevantReadingNotes(readingNotes, {
        activeParagraphText,
        precedingHeading,
        compass: projectConfig.compass,
        maxCount: 3,
      }),
    [readingNotes, activeParagraphText, precedingHeading, projectConfig.compass]
  );

  const sectionCitationStatus = useMemo(
    () =>
      isAcademicMode
        ? evaluateSectionCitationStatus({
            docHtml,
            precedingHeading,
            headings,
            activeParagraphText,
          })
        : null,
    [isAcademicMode, docHtml, precedingHeading, headings, activeParagraphText]
  );

  const mentorNextStep = useMemo(
    () =>
      evaluateMentorNextStep({
        projectConfig,
        headings,
        paragraphs,
        wordCount: currentWordCount,
        precedingHeading,
        activeParagraphText,
        docHtml,
        citations,
        analysis: report,
        checkedChecklistIds,
        locale: uiLocale,
        experienceLevel,
      }),
    [
      projectConfig,
      headings,
      paragraphs,
      currentWordCount,
      precedingHeading,
      activeParagraphText,
      docHtml,
      citations,
      report,
      checkedChecklistIds,
      uiLocale,
      experienceLevel,
    ]
  );

  const sessionResumeSummary = useMemo(
    () =>
      buildSessionResumeSummary({
        previousCheckpoint: previousCheckpointRef.current,
        recentActions: sessionState.recentActions,
        snapshot: projectMemorySnapshot,
        currentWordCount,
        topInsight: crossReasoningReport.topInsights[0] || null,
        mentorNextStep,
        locale: uiLocale,
        now: rhythmTick,
      }),
    [
      sessionState.recentActions,
      projectMemorySnapshot,
      currentWordCount,
      crossReasoningReport.topInsights,
      mentorNextStep,
      uiLocale,
      rhythmTick,
    ]
  );

  const handleExecuteMentorStep = (step: MentorNextStep) => {
    recordSessionAction('mentor-step', step.title, precedingHeading || undefined);
    onTabChange(step.target.tab);
    if (step.target.planningSub) onPlanningSubTabChange(step.target.planningSub);
    if (step.target.liveSub) onLiveSubTabChange(step.target.liveSub);
    if (step.target.reviewSub) onReviewSubTabChange(step.target.reviewSub);
    if (step.target.jurySub) {
      setRequestedJurySub({ sub: step.target.jurySub, signal: Date.now() });
    }
    if (step.target.citationsSub) onCitationsSubTabChange?.(step.target.citationsSub);
    if (step.target.focusField) {
      setCompassFocusTarget({ field: step.target.focusField, signal: Date.now() });
    }
  };

  const handleExecuteInsight = (insight: CrossInsight) => {
    recordSessionAction('insight-accepted', insight.title, insight.sectionHeading);
    if (typeof insight.target.outlineIndex === 'number') {
      onJumpToOutlineIndex(insight.target.outlineIndex);
    }
    onTabChange(insight.target.tab);
    if (insight.target.planningSub) onPlanningSubTabChange(insight.target.planningSub);
    if (insight.target.liveSub) onLiveSubTabChange(insight.target.liveSub);
    if (insight.target.reviewSub) onReviewSubTabChange(insight.target.reviewSub);
    if (insight.target.jurySub) {
      setRequestedJurySub({ sub: insight.target.jurySub, signal: Date.now() });
    }
    if (insight.target.citationsSub) onCitationsSubTabChange?.(insight.target.citationsSub);
    if (insight.target.focusField) {
      setCompassFocusTarget({ field: insight.target.focusField, signal: Date.now() });
    }
  };

  const handleExecuteRhythmShortcut = (signal: WritingRhythmSignal) => {
    if (!signal.target) return;
    onTabChange(signal.target.tab);
    if (signal.target.liveSub) onLiveSubTabChange(signal.target.liveSub);
    if (signal.target.citationsSub) onCitationsSubTabChange?.(signal.target.citationsSub);
    if (signal.target.coachSection) {
      setRequestedCoachAction({ section: signal.target.coachSection, signal: Date.now() });
    }
  };

  const handleResumeSession = (summary: SessionResumeSummary) => {
    setResumeDismissedInView(true);
    const topInsight = crossReasoningReport.topInsights[0] || null;
    if (summary.targetKind === 'insight' && topInsight) {
      handleExecuteInsight(topInsight);
      return;
    }
    if (summary.targetKind === 'section' && typeof summary.lastOutlineIndex === 'number') {
      onJumpToOutlineIndex(summary.lastOutlineIndex);
      recordSessionAction(
        'mentor-step',
        summary.lastSectionHeading
          ? `${pick('Retomada em', 'Resumed')} ${summary.lastSectionHeading}`
          : summary.ctaLabel,
        summary.lastSectionHeading
      );
      return;
    }
    handleExecuteMentorStep(mentorNextStep);
  };

  const handleDismissResumeBanner = () => {
    setResumeDismissedInView(true);
    setSessionState((prev) => {
      const next: ScopedSessionContinuityState = {
        ...prev,
        resumeDismissedAt: Date.now(),
      };
      saveScopedSessionContinuity(scopeKey, next);
      return next;
    });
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
                <span className="inline-flex items-center gap-1 text-[13.5px] text-[var(--text-muted)] shrink-0">
                  <Lock className="w-2.5 h-2.5 text-[var(--accent-ink)]" aria-hidden="true" />
                  <span>{activeModeDef.shortName}</span>
                </span>
              </div>
              {!isShaded && (
                <p className="text-[13.5px] text-[var(--text-subtle)] truncate">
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
              className="px-2 py-1 rounded border text-[14px] font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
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
                className="px-2 py-1 rounded border text-[14px] font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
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
              title: isAcademicMode
                ? pick('Planejar: Fases, Bússola, Ideias, 20Q e Esquemas', 'Plan: Phases, Compass, Ideas, 20Q & Schemes')
                : pick('Planejar: Ideias, 20Q e Esquemas', 'Plan: Ideas, 20Q & Schemes'),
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
              label: (() => {
                const reviewBase = expanded
                  ? isAcademicMode
                    ? pick('Revisão & Banca', 'Review & Jury')
                    : pick('Revisão & Estilo', 'Review & Style')
                  : t('tabReviewJury');
                return totalAlertCount > 0 ? `${reviewBase} (${totalAlertCount})` : reviewBase;
              })(),
              title: isAcademicMode
                ? pick('Revisão, Normas, EQUATOR, Banca & Guia de Redação', 'Review, Standards, EQUATOR, Jury & Writing Guide')
                : pick('Revisão de Estilo, Diagnóstico & Guia de Redação', 'Style Review, Diagnostics & Writing Guide'),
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
            className={`py-2 text-[14px] font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap px-1 truncate ${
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
        className="px-3 py-1.5 border-b text-[13.5px] flex items-center justify-between gap-2 shrink-0"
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
                className="text-[13px] font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                title={pick(`Sincronizar guia com o esquema detetado (${report.detectedScheme.label})`, `Sync coach with detected scheme (${report.detectedScheme.label})`)}
              >
                {pick('Sincronizar estilo', 'Sync style')}
              </button>
            )}
          <div
            className="inline-flex rounded border p-0.5 shrink-0"
            role="group"
            aria-label={pick('Nível de acompanhamento do assistente', 'Assistant guidance level')}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {(
              [
                ['iniciante', pick('Iniciante', 'Beginner')],
                ['avancado', pick('Avançado', 'Advanced')],
              ] as const
            ).map(([lvl, label]) => {
              const active = experienceLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleChangeExperienceLevel(lvl)}
                  className="px-1.5 py-0.5 rounded text-[12.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-ink)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Proactive Mentor Advisor Banner */}
      <MentorNextStepCard
        step={mentorNextStep}
        isAlreadyAtTarget={
          activeTab === mentorNextStep.target.tab &&
          (!mentorNextStep.target.planningSub || planningSubTab === mentorNextStep.target.planningSub) &&
          (!mentorNextStep.target.liveSub || liveSubTab === mentorNextStep.target.liveSub) &&
          (!mentorNextStep.target.reviewSub || reviewSubTab === mentorNextStep.target.reviewSub) &&
          (!mentorNextStep.target.citationsSub || citationsSubTab === mentorNextStep.target.citationsSub) &&
          !mentorNextStep.target.jurySub &&
          !mentorNextStep.target.focusField
        }
        onExecuteAction={handleExecuteMentorStep}
        topInsight={crossReasoningReport.topInsights[0] || null}
        onExecuteInsight={handleExecuteInsight}
        rhythm={writingRhythm}
        onExecuteRhythmShortcut={handleExecuteRhythmShortcut}
      />

      {/* Session Resume Banner (Onda 6) */}
      {!resumeDismissedInView && sessionResumeSummary.hasMeaningfulHistory && (
        <SessionResumeBanner
          summary={sessionResumeSummary}
          onResume={handleResumeSession}
          onDismiss={handleDismissResumeBanner}
        />
      )}

      {/* Unified Live Project Memory Snapshot & Cross-Reasoning Priorities (Ondas 4–6) */}
      <ProjectMemoryCard
        snapshot={projectMemorySnapshot}
        crossReasoning={crossReasoningReport}
        recentActions={sessionState.recentActions}
        isAcademicMode={isAcademicMode}
        onJumpToOutlineIndex={onJumpToOutlineIndex}
        onSetSectionMaturity={handleSetSectionMaturity}
        onRestoreAlert={handleRestoreAlert}
        onRestoreAllAlerts={handleRestoreAllAlerts}
        onExecuteInsight={handleExecuteInsight}
        onDismissInsight={handleDismissAlert}
        canEvolveProposal={projectConfig.mode === 'projeto-pesquisa'}
        hasEvolutionBackup={hasEvolutionBackup}
        onOpenEvolveModal={onOpenEvolveModal}
        onRestoreOriginalProposal={onRestoreOriginalProposal}
      />

      {/* TAB 1: PLANEJAR (Ideias + Motor 20Q + Oficina de Esquemas) */}
      {activeTab === 'planejar' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Sub-tabs inside Planejar: guided flow first in Academic mode; Ideias/20Q/Esquemas grouped under optional disclosure */}
          <div
            className="px-3 pt-2.5 pb-2 border-b shrink-0 space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {isAcademicMode ? (
              <>
                <div
                  className="grid grid-cols-2 p-0.5 rounded-md border text-[14px]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  role="tablist"
                  aria-label={pick('Fluxo guiado académico', 'Academic guided flow')}
                >
                  {visiblePlanningTabs.includes('bussola') && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={planningSubTab === 'bussola'}
                      onClick={() => onPlanningSubTabChange('bussola')}
                      className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                        planningSubTab === 'bussola'
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5 shrink-0" />
                      <span>{pick('Guia & Bússola', 'Guide & Compass')}</span>
                    </button>
                  )}
                  {visiblePlanningTabs.includes('fases') && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={planningSubTab === 'fases'}
                      onClick={() => onPlanningSubTabChange('fases')}
                      className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                        planningSubTab === 'fases'
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <ListOrdered className="w-3.5 h-3.5 shrink-0" />
                      <span>{pick('Mapa de Fases', 'Phase Map')}</span>
                    </button>
                  )}
                </div>

                <div>
                  <button
                    type="button"
                    aria-expanded={showAdvancedPlanning}
                    onClick={() => setShowAdvancedPlanning((v) => !v)}
                    className="w-full px-1 py-0.5 text-[13.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--accent-ink)] flex items-center justify-between cursor-pointer"
                  >
                    <span>
                      {pick(
                        'Ferramentas de desbloqueio & estrutura avançada',
                        'Unblocking & advanced structure tools'
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--accent-ink)]">
                      <span>{showAdvancedPlanning ? pick('Ocultar', 'Hide') : pick('Mostrar (3)', 'Show (3)')}</span>
                      {showAdvancedPlanning ? (
                        <ChevronUp className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3 h-3" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {showAdvancedPlanning && (
                    <div
                      className="mt-1 grid grid-cols-3 p-0.5 rounded-md border text-[13.5px]"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                      }}
                      role="tablist"
                      aria-label={pick('Ferramentas avançadas de planeamento', 'Advanced planning tools')}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={planningSubTab === 'ideias'}
                        onClick={() => onPlanningSubTabChange('ideias')}
                        className={`py-1 px-1.5 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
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
                        className={`py-1 px-1.5 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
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
                        className={`py-1 px-1.5 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                          planningSubTab === 'esquemas'
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <Layers className="w-3 h-3 shrink-0" />
                        <span>{t('subSchemes')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div
                className="grid grid-cols-3 p-0.5 rounded-md border text-[13.5px]"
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
                  aria-selected={planningSubTab === 'ideias'}
                  onClick={() => onPlanningSubTabChange('ideias')}
                  className={`py-1.5 px-2 rounded font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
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
                    planningSubTab === 'esquemas'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <Layers className="w-3 h-3 shrink-0" />
                  <span>{t('subSchemes')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
            <div className={expanded ? 'max-w-5xl mx-auto w-full space-y-5' : 'space-y-3.5'}>
              {isAcademicMode && planningSubTab === 'fases' && (
                <PhaseFlowPanel
                  scopeKey={scopeKey}
                  config={projectConfig}
                  headings={headings}
                  paragraphs={paragraphs}
                  precedingHeading={precedingHeading}
                  expanded={expanded}
                  experienceLevel={experienceLevel}
                  onInsertHtml={onInsertHtml}
                  onJumpToCompass={() => onPlanningSubTabChange('bussola')}
                />
              )}

              {isAcademicMode && planningSubTab === 'bussola' && (
                <CompassMethodPanel
                  config={projectConfig}
                  activeProfile={activeProfile}
                  currentTitle={currentTitle}
                  headings={headings}
                  paragraphs={paragraphs}
                  expanded={expanded}
                  experienceLevel={experienceLevel}
                  focusFieldTarget={compassFocusTarget}
                  onChangeConfig={onChangeProjectConfig}
                  onApplySkeletonHtml={onApplySchemeHtml}
                  onInsertHtml={onInsertHtml}
                  onUpdateDocumentTitle={onUpdateDocumentTitle}
                />
              )}

              {/* SUB-TAB 1A: IDEIAS (Brainstorming + Ordem Ideal de Apresentação) */}
              {planningSubTab === 'ideias' && (
                <>
                  {!isAcademicMode && (
                    <div className="mb-3 space-y-2.5">
                      <TopicSetupCard
                        config={projectConfig}
                        isAcademic={false}
                        experienceLevel={experienceLevel}
                        currentTitle={currentTitle}
                        onChangeConfig={onChangeProjectConfig}
                        onUpdateDocumentTitle={onUpdateDocumentTitle}
                      />
                      <ModePedagogyCard
                        modeId={projectConfig.mode}
                        defaultOpen={experienceLevel === 'iniciante'}
                      />
                    </div>
                  )}
                  <BrainstormPanel
                  useWideGrid={useWideGrid}
                  currentTitle={currentTitle}
                  brainstormTopic={brainstormTopic}
                  setBrainstormTopic={setBrainstormTopic}
                  ideaOrderMode={ideaOrderMode}
                  setIdeaOrderMode={setIdeaOrderMode}
                  idealCardOrder={idealCardOrder}
                  idealRankById={idealRankById}
                  brainstormPrompts={brainstormPrompts}
                  ideaCategory={ideaCategory}
                  setIdeaCategory={setIdeaCategory}
                  ideaText={ideaText}
                  setIdeaText={setIdeaText}
                  brainstormCards={brainstormCards}
                  brainstormSchemeReason={brainstormSchemeSuggestion.reason}
                  onAddIdeaCard={handleAddIdeaCard}
                  onMoveIdeaCard={handleMoveIdeaCard}
                  onRemoveIdeaCard={(id) =>
                    setBrainstormCards((prev) => prev.filter((c) => c.id !== id))
                  }
                  onClearBoard={() => setBrainstormCards([])}
                  onApplyIdealOrder={handleApplyIdealOrder}
                  onBuildBrainstormDraft={handleBuildBrainstormDraft}
                  onSendIdeasToSchemeBuilder={handleSendIdeasToSchemeBuilder}
                  hasCompassData={hasCompassData}
                  onImportFromCompass={handleImportCompassToBrainstorm}
                  />
                </>
              )}

              {/* SUB-TAB 1B: MOTOR 20Q */}
              {planningSubTab === '20q' && (
                <TwentyQPanel
                  useWideGrid={useWideGrid}
                  answeredCount={twentyQResult.answeredCount}
                  hasHistory={twentyQHistory.length > 0}
                  nextQuestion={nextQuestion}
                  candidates={twentyQResult.candidates}
                  onAnswer={handleAnswer20Q}
                  onUndo={handleUndo20Q}
                  onReset={handleReset20Q}
                  onApplyTarget={onApplyTwentyQTarget}
                  onOpenInWorkshop={(targetId) => {
                    onStyleChange(targetId);
                    setSelectedSchemeId(targetId);
                    onPlanningSubTabChange('esquemas');
                  }}
                />
              )}

              {/* SUB-TAB 1C: OFICINA DOS 14 ESQUEMAS */}
              {planningSubTab === 'esquemas' && (
                <SchemesWorkshopPanel
                  useWideGrid={useWideGrid}
                  selectedSchemeId={selectedSchemeId}
                  selectedScheme={selectedScheme}
                  schemeValues={schemeValues}
                  brainstormCardCount={brainstormCards.length}
                  hasCompassData={hasCompassData}
                  onSelectScheme={(nextId) => {
                    setSelectedSchemeId(nextId);
                    setSchemeValues({});
                    onStyleChange(nextId);
                  }}
                  onChangeFieldValue={(key, value) =>
                    setSchemeValues((prev) => ({ ...prev, [key]: value }))
                  }
                  onImportFromBoard={() =>
                    setSchemeValues(
                      mapBrainstormCardsToSchemeFields(
                        brainstormTopic || currentTitle,
                        idealCardOrder.orderedCards,
                        selectedSchemeId
                      )
                    )
                  }
                  onImportFromCompass={handleImportCompassToScheme}
                  onGenerateScheme={handleGenerateScheme}
                />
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
              className="grid grid-cols-3 p-0.5 rounded-md border text-[14px]"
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
              {/* Style selector shown prominently in non-academic mode; tucked under rhetorical disclosure in academic mode */}
              {!isAcademicMode && (
                <section className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="liveStyleSelect"
                      className="text-[14px] font-semibold text-[var(--text-subtle)]"
                    >
                      {pick('Estilo orientador ao vivo', 'Live coaching style')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        onTabChange('planejar');
                        onPlanningSubTabChange('20q');
                      }}
                      className="text-[13.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      {pick('Descobrir via 20Q', 'Discover via 20Q')}
                    </button>
                  </div>
                  <select
                    id="liveStyleSelect"
                    value={activeStyleId}
                    onChange={(e) => onStyleChange(e.target.value as WritingStyleId)}
                    className="w-full px-2.5 py-1.5 rounded border text-sm cursor-pointer"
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
              )}

          {/* Unified Active Paragraph Focus Card (1 goal + pending move starter + proactive citation nudge) */}
          <section
            className="p-3 rounded-md border space-y-2"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[14px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
                {paragraphCoach.roleLabel}
                {activeAcademicPhaseLabel ? ` · ${activeAcademicPhaseLabel}` : ''}
              </span>
              <span className="font-code tabular-nums text-[13.5px] text-[var(--text-subtle)] shrink-0">
                {paragraphCoach.wordCount} {pick('pal.', 'words')} · {doneSteps}/{paragraphCoach.steps.length} {pick('passos', 'steps')}
              </span>
            </div>
            <p className="text-[14.5px] text-[var(--text-ink)] leading-relaxed font-medium">
              {paragraphCoach.nextMoveSummary}
            </p>
            {isAcademicMode && (() => {
              const nextPending = paragraphCoach.steps.filter((s) => !s.done).slice(0, 1);
              if (nextPending.length === 0) return null;
              const st = nextPending[0];
              return (
                <div
                  className="pt-2 border-t space-y-1"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="text-[14px] text-[var(--text-muted)] leading-snug">
                    <span className="font-semibold text-[var(--text-ink)]">{pick('Próximo foco:', 'Next focus:')}</span>{' '}
                    {st.label}
                  </div>
                  {st.insertSample && (
                    <button
                      type="button"
                      onClick={() => onInsertConnector(st.insertSample!)}
                      className="px-2 py-0.5 rounded border text-[13.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)]"
                      style={{
                        borderColor: 'var(--accent-ink)',
                        color: 'var(--accent-ink)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>{pick('Inserir arranque sugerido', 'Insert suggested starter')}</span>
                    </button>
                  )}
                </div>
              );
            })()}
            {sectionCitationStatus?.needsCitation && (
              <div className="p-2 rounded border border-amber-300 bg-amber-50 text-amber-950 flex items-center justify-between gap-2 text-[13.5px]">
                <span className="min-w-0 leading-snug">
                  {pick(
                    `0 citações em ${sectionCitationStatus.phaseLabel}. Sustente as afirmações.`,
                    `0 citations in ${sectionCitationStatus.phaseLabel}. Back up your claims.`
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('citacoes');
                    onCitationsSubTabChange?.('bib');
                  }}
                  className="font-semibold text-amber-900 underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {pick('Inserir fonte', 'Insert source')}
                </button>
              </div>
            )}
          </section>

          {/* Contextual Bridge: Matching Brainstorm Cards for Active Paragraph */}
          {matchingBrainstormForRole.length > 0 && (
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
                  {pick('Do seu mural de ideias para este bloco', 'From your idea board for this block')}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('planejar');
                    onPlanningSubTabChange('ideias');
                  }}
                  className="text-[13.5px] text-[var(--accent-ink)] hover:underline cursor-pointer"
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
                      <span className="text-[13px] font-semibold text-[var(--accent-ink)] block">
                        {BRAINSTORM_CATEGORY_META[card.category].badge}
                      </span>
                      <span className="text-[14px] text-[var(--text-ink)] line-clamp-2">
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
              <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
                {pick('Sugestor de conectivos no cursor', 'Connector suggester at cursor')}
              </h4>
              <button
                type="button"
                onClick={() => onLiveSubTabChange('conectivos')}
                className="text-[13.5px] text-[var(--accent-ink)] hover:underline cursor-pointer"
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
                          <span className="text-sm font-semibold text-[var(--accent-ink)] group-hover:underline">
                            “{sug.connector.trim()}”
                          </span>
                          <span className="text-[13px] font-medium text-[var(--text-subtle)] shrink-0">
                            {sug.pathLabel}
                          </span>
                        </div>
                        <p className="text-[14px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {sug.why}
                        </p>
                        {sug.exampleSnippet && (
                          <p className="mt-1.5 text-[14px] font-editorial-prose italic text-[var(--text-ink)] leading-snug">
                            <span className="not-italic font-sans font-semibold text-[13px] text-[var(--text-subtle)] mr-1">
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
                        className="px-2.5 pb-2.5 pt-2 border-t text-[14px] space-y-1"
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

          {/* Paragraph Step-by-Step Checklist (collapsed as fine-tuning in academic mode to avoid double checklist) */}
          {isAcademicMode ? (
            <details
              className="rounded-lg border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <summary className="px-3 py-2 text-[14px] font-semibold text-[var(--text-ink)] cursor-pointer select-none flex items-center justify-between gap-2">
                <span>
                  {pick('Ajuste retórico & estilo', 'Rhetorical fine-tuning & style')}
                </span>
                <span className="font-code text-[13px] font-normal text-[var(--text-subtle)]">
                  {activeStyleMeta.label.split('—')[0].trim()} · {doneSteps}/{paragraphCoach.steps.length}
                </span>
              </summary>
              <div
                className="p-2.5 space-y-2.5 border-t"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="liveStyleSelect"
                      className="text-[13.5px] font-semibold text-[var(--text-subtle)]"
                    >
                      {pick('Estilo retórico do parágrafo', 'Paragraph rhetorical style')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        onTabChange('planejar');
                        onPlanningSubTabChange('20q');
                      }}
                      className="text-[13px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                    >
                      {pick('Descobrir via 20Q', 'Discover via 20Q')}
                    </button>
                  </div>
                  <select
                    id="liveStyleSelect"
                    value={activeStyleId}
                    onChange={(e) => onStyleChange(e.target.value as WritingStyleId)}
                    className="w-full px-2 py-1 rounded border text-[14px] cursor-pointer"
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
                </div>

                <div className="space-y-1.5">
                  {paragraphCoach.steps.map((step) => (
                    <div
                      key={step.id}
                      className="p-2 rounded border text-sm space-y-1"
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
                          <p className="text-[13.5px] text-[var(--text-muted)] mt-0.5 leading-snug">
                            {step.hint}
                          </p>
                          {!step.done && step.insertSample && (
                            <button
                              type="button"
                              onClick={() => onInsertConnector(step.insertSample!)}
                              className="mt-1 px-2 py-0.5 rounded border text-[13px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)]"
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
              </div>
            </details>
          ) : (
            <section className="space-y-1.5">
              <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
                {pick('Passos para construir este parágrafo', 'Steps to build this paragraph')}
              </h4>
              <div className="space-y-1.5">
                {paragraphCoach.steps.map((step) => (
                  <div
                    key={step.id}
                    className="p-2.5 rounded border text-sm space-y-1"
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
                        <p className="text-[14px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {step.hint}
                        </p>
                        {!step.done && step.insertSample && (
                          <button
                            type="button"
                            onClick={() => onInsertConnector(step.insertSample!)}
                            className="mt-1.5 px-2 py-0.5 rounded border text-[13.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)]"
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
          )}

          {/* Active Paragraph Warnings / Errors to Avoid */}
          {paragraphCoach.warnings.length > 0 && (
            <section className="space-y-1.5">
              <h4 className="text-[14px] font-semibold text-[var(--danger-ink)]">
                {pick('Atenção neste parágrafo', 'Watch out in this paragraph')}
              </h4>
              <div className="space-y-1.5">
                {paragraphCoach.warnings.map((w) => {
                  const whyKey = `coach-${w.id}`;
                  const showWhy = Boolean(expandedWhyIds[whyKey]);
                  return (
                  <div
                    key={w.id}
                    className="p-2.5 rounded border text-sm space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--warn-ink)',
                    }}
                  >
                    <div className="font-semibold text-[var(--text-ink)]">{w.title}</div>
                    <p className="text-[14px] text-[var(--text-muted)]">{w.detail}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {w.fixAction && (
                        <button
                          type="button"
                          onClick={() => onApplyQuickFix(w.fixAction!.find, w.fixAction!.replace)}
                          className="px-2 py-0.5 rounded text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer"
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
                        className="px-1.5 py-0.5 rounded border text-[13.5px] font-medium text-[var(--text-subtle)] hover:text-[var(--accent-ink)] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('Porquê?', 'Why?')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJumpToRuleInGuia(w.ruleRef)}
                        className="text-[13.5px] text-[var(--text-subtle)] hover:text-[var(--accent-ink)] hover:underline cursor-pointer"
                      >
                        {pick('Ver regra →', 'View rule →')}
                      </button>
                    </div>
                    {showWhy && (
                      <div
                        className="p-2 rounded border text-[13.5px] space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="font-semibold text-[var(--text-ink)]">
                          {pick('Fundamento:', 'Rationale:')} {w.ruleRef}
                        </div>
                        <div className="text-[13px] text-[var(--text-subtle)]">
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

          {/* Quick Zettelkasten Notes Bridge inside Ao Vivo (collapsed by default to keep live writing clean) */}
          {rankedReadingNotes.length > 0 && (
            <details
              className="rounded-lg border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <summary className="px-3 py-2 text-[14px] font-semibold text-[var(--text-ink)] cursor-pointer select-none flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <GitFork className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
                  <span>{pick('Fichas Zettelkasten ao lado', 'Zettelkasten Notes at Hand')}</span>
                </span>
                <span className="text-[13px] font-normal text-[var(--text-subtle)]">
                  {rankedReadingNotes.length}{' '}
                  {rankedReadingNotes.some((r) => r.matchedTerms.length > 0)
                    ? pick('relevante(s)', 'matched')
                    : pick('ficha(s)', 'note(s)')}
                </span>
              </summary>
              <div
                className="p-2.5 space-y-1.5 border-t"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onTabChange('citacoes');
                      onCitationsSubTabChange?.('fichamento');
                    }}
                    className="text-[13.5px] text-[var(--accent-ink)] hover:underline cursor-pointer"
                  >
                    {pick('Abrir rede →', 'Open network →')}
                  </button>
                </div>
                {rankedReadingNotes.map(({ note, matchedTerms }) => {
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
                        borderColor: matchedTerms.length > 0 ? 'var(--border-strong)' : 'var(--border-hairline)',
                      }}
                      title={pick('Inserir ficha com citação no cursor', 'Insert note with citation at cursor')}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--accent-ink)] flex flex-wrap items-center gap-1">
                          {note.zettelCode && <span className="font-code">{note.zettelCode}</span>}
                          <span>@{note.citeKey}</span>
                          {connected.length > 0 && (
                            <span className="text-[var(--text-subtle)]">
                              · {connected.length} ↔
                            </span>
                          )}
                          {matchedTerms.length > 0 && (
                            <span className="text-[var(--ok-ink)] font-normal">
                              · {pick('Relevante:', 'Match:')} {matchedTerms.slice(0, 2).join(', ')}
                            </span>
                          )}
                        </div>
                        <span className="text-[14px] text-[var(--text-ink)] line-clamp-2">
                          {note.title ? `${note.title} — ` : ''}
                          {note.quoteText}
                        </span>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5" />
                    </button>
                  );
                })}
              </div>
            </details>
          )}

          {isAcademicMode && (
            <LiveCoachAcademicBlock
              config={projectConfig}
              currentTitle={currentTitle}
              currentWordCount={currentWordCount}
              headings={headings}
              paragraphs={paragraphs}
              precedingHeading={precedingHeading}
              activeParagraphText={activeParagraphText}
              experienceLevel={experienceLevel}
              writingPhase={writingPhase}
              hideDriftAlert={Boolean(mentorNextStep.secondaryHint)}
              onInsertTextOrHtml={onInsertHtml}
              onOpenPhaseGuide={() => {
                onTabChange('planejar');
                onPlanningSubTabChange('fases');
              }}
              onOpenArgueTab={() => onLiveSubTabChange('argumentar')}
              requestedCoachAction={requestedCoachAction}
            />
          )}
            </div>
          )}

          {liveSubTab === 'argumentar' && (
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
              <ArgumentationPanel
                scopeKey={scopeKey}
                activeParagraphText={activeParagraphText}
                precedingHeading={precedingHeading}
                headings={headings}
                isHeadingBlock={paragraphCoach.role === 'titulo'}
                expanded={expanded}
                compass={isAcademicMode ? projectConfig.compass : undefined}
                readingNotes={readingNotes}
                citations={citations}
                onOpenCitations={() => {
                  onTabChange('citacoes');
                  onCitationsSubTabChange?.('bib');
                }}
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
            scopeKey={scopeKey}
            config={projectConfig}
            currentTitle={currentTitle}
            experienceLevel={experienceLevel}
            docHtml={docHtml}
            citations={citations}
            citationStyle={projectConfig.citationStyle}
            allCitationStyles={allCitationStyles}
            citationRulesRevision={citationRulesRevision}
            readingNotes={readingNotes}
            initialSubTab={citationsSubTab}
            onChangeStyle={(style) =>
              onChangeProjectConfig((p) => ({ ...p, citationStyle: style }))
            }
            onOpenCitationModal={onOpenCitationModal}
            onOpenCitationRulesModal={onOpenCitationRulesModal}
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
            className="px-3 pt-2.5 pb-2 border-b shrink-0 space-y-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div
              className="grid grid-cols-2 p-0.5 rounded-md border text-[14px]"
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
                {isAcademicMode
                  ? pick('Revisão & Banca', 'Review & Jury')
                  : pick('Revisão & Estilo', 'Review & Style')}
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
            {reviewSubTab === 'revisao' && (
              <div className="flex items-center justify-between gap-2 text-[13.5px]">
                <span className="text-[var(--text-subtle)] truncate">
                  {uiLocale === 'en' ? academicProfile.labelEn : academicProfile.labelPt}
                </span>
                <div
                  className="inline-flex rounded border p-0.5 shrink-0"
                  role="group"
                  aria-label={pick('Fase de escrita', 'Writing phase')}
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {(
                    [
                      ['draft', pick('Rascunho', 'Draft')],
                      ['review', pick('Revisão', 'Review')],
                    ] as const
                  ).map(([phase, label]) => {
                    const active = writingPhase === phase;
                    return (
                      <button
                        key={phase}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleChangeWritingPhase(phase)}
                        className="px-2 py-0.5 rounded text-[13px] font-semibold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent-ink)' : 'transparent',
                          color: active ? '#FFFFFF' : 'var(--text-muted)',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {reviewSubTab === 'guia' ? (
            <div className="flex-1 overflow-y-auto p-3.5">
              <WritingGuidePanel highlightedGrammarTitle={highlightedGrammarTitle} />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              <PreDeliveryShieldCard
                report={preDeliveryReport}
                showPredatoryCheck={academicProfile.showPredatoryCheck}
                predatoryChecks={predatoryChecks}
                dismissedIds={dismissedAlerts}
                onTogglePredatoryCheck={handleTogglePredatoryCheck}
                onJumpToParagraph={onJumpToParagraph}
                onDismissAlert={handleDismissAlert}
              />
              {isAcademicMode && (
                <ReviewJuryPanel
                  scopeKey={scopeKey}
                  config={projectConfig}
                  activeProfile={activeProfile}
                  currentTitle={currentTitle}
                  docHtml={docHtml}
                  outline={outline}
                  analysis={report}
                  citations={citations}
                  checkedIds={checkedChecklistIds}
                  checklistSectionLinks={checklistSectionLinks}
                  requestedJurySub={requestedJurySub}
                  experienceLevel={experienceLevel}
                  onToggleCheck={onToggleChecklistItem}
                  onSetSectionLink={onSetChecklistSectionLink}
                  onBulkSetSectionLinks={onBulkSetChecklistLinks}
                  onJumpToParagraph={onJumpToParagraph}
                  onJumpToOutlineIndex={onJumpToOutlineIndex}
                  onInsertPrismaDiagram={onInsertPrismaDiagram}
                  onInsertHtml={onInsertHtml}
                  onOpenLiveCoach={() => {
                    onTabChange('live');
                    onLiveSubTabChange('coach');
                  }}
                  onChangeConfig={onChangeProjectConfig}
                />
              )}
              {!isAcademicMode && (
                <ModePedagogyCard
                  modeId={projectConfig.mode}
                  defaultOpen={experienceLevel === 'iniciante'}
                />
              )}
              <ReviewDiagnosticsBlock
                report={report}
                activeStyleId={activeStyleId}
                errorCount={errorCount}
                warnCount={warnCount}
                expandedWhyIds={expandedWhyIds}
                toggleWhy={toggleWhy}
                resolveIssueSourceRef={resolveIssueSourceRef}
                onStyleChange={onStyleChange}
                onJumpToParagraph={onJumpToParagraph}
                onApplyQuickFix={onApplyQuickFix}
                onJumpToBrainstormCategory={handleJumpToBrainstormCategory}
                onJumpToRuleInGuia={handleJumpToRuleInGuia}
                writingPhase={writingPhase}
                onChangeWritingPhase={handleChangeWritingPhase}
                academicProfile={academicProfile}
                voiceOverride={voiceOverride}
                onChangeVoiceOverride={handleChangeVoiceOverride}
                calibratedAlerts={calibratedAlerts}
                dismissedIds={dismissedAlerts}
                dismissedCount={dismissedCount}
                onDismissAlert={handleDismissAlert}
                onRestoreDismissed={handleRestoreAllAlerts}
              />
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
