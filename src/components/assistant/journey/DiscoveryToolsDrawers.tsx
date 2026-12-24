import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Lightbulb } from 'lucide-react';
import type {
  AssistantExperienceLevel,
  BrainstormCard,
  BrainstormCategory,
  ProjectConfig,
  TwentyQAnswer,
  TwentyQTargetId,
  WritingAnalysisReport,
  WritingStyleId,
} from '../../../types/editor';
import {
  loadScopedBrainstorm,
  loadScopedTwentyQ,
  saveScopedBrainstorm,
  saveScopedSchemeValues,
  saveScopedTwentyQ,
} from '../../../utils/assistantStorage';
import {
  buildDraftFromBrainstorm,
  computeIdealCardOrder,
  evaluateTwentyQ,
  generateBrainstormPrompts,
  mapBrainstormCardsToSchemeFields,
  pickNextTwentyQQuestion,
  styleIdToSchemeId,
  suggestSchemeFromCards,
} from '../../../utils/writingAssistant';
import { buildBrainstormFromCompass } from '../../../utils/mentorEngine';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import type { JourneyStationId } from '../../../utils/journeyEngine';
import { BrainstormPanel } from '../BrainstormPanel';
import { TwentyQPanel } from '../TwentyQPanel';

interface DiscoveryToolsDrawersProps {
  scopeKey: string;
  config: ProjectConfig;
  experienceLevel?: AssistantExperienceLevel;
  currentTitle: string;
  activeStyleId: WritingStyleId;
  report: WritingAnalysisReport;
  onApplySchemeHtml: (title: string, html: string) => void;
  onApplyTwentyQTarget: (targetId: TwentyQTargetId, mode: 'style' | 'draft') => void;
  onNavigate: (id: JourneyStationId) => void;
  onBrainstormChange?: (cards: BrainstormCard[]) => void;
  onTwentyQChange?: (answeredCount: number) => void;
  onSchemePreselected?: (schemeId: string) => void;
  brainstormJumpRequest?: { category: BrainstormCategory; starter: string; signal: number } | null;
}

export const DiscoveryToolsDrawers: React.FC<DiscoveryToolsDrawersProps> = ({
  scopeKey,
  config,
  experienceLevel = 'iniciante',
  currentTitle,
  activeStyleId,
  report,
  onApplySchemeHtml,
  onApplyTwentyQTarget,
  onNavigate,
  onBrainstormChange,
  onTwentyQChange,
  onSchemePreselected,
  brainstormJumpRequest,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const isGuided = experienceLevel === 'iniciante';

  const [showBrainstorm, setShowBrainstorm] = useState(false);
  const [showTwentyQ, setShowTwentyQ] = useState(false);

  // Scoped Brainstorm state
  const [brainstormTopic, setBrainstormTopic] = useState('');
  const [brainstormCards, setBrainstormCards] = useState<BrainstormCard[]>([]);
  const [ideaOrderMode, setIdeaOrderMode] = useState<'active' | 'auto'>('active');
  const [ideaCategory, setIdeaCategory] = useState<BrainstormCategory>('tese');
  const [ideaText, setIdeaText] = useState('');

  // Scoped 20Q state
  const [twentyQAnswers, setTwentyQAnswers] = useState<Record<string, TwentyQAnswer>>({});
  const [twentyQHistory, setTwentyQHistory] = useState<string[]>([]);

  useEffect(() => {
    const bs = loadScopedBrainstorm(scopeKey);
    setBrainstormTopic(bs.topic);
    setBrainstormCards(bs.cards);
    onBrainstormChange?.(bs.cards);

    const tq = loadScopedTwentyQ(scopeKey);
    setTwentyQAnswers(tq.answers);
    setTwentyQHistory(tq.history);
    onTwentyQChange?.(Object.keys(tq.answers).length);
  }, [scopeKey]);

  useEffect(() => {
    if (!brainstormJumpRequest) return;
    setShowBrainstorm(true);
    setIdeaCategory(brainstormJumpRequest.category);
    setIdeaText(brainstormJumpRequest.starter);
  }, [brainstormJumpRequest]);

  const persistBrainstorm = (nextTopic: string, nextCards: BrainstormCard[]) => {
    setBrainstormTopic(nextTopic);
    setBrainstormCards(nextCards);
    saveScopedBrainstorm(scopeKey, { topic: nextTopic, cards: nextCards });
    onBrainstormChange?.(nextCards);
  };

  const persistTwentyQ = (
    nextAnswers: Record<string, TwentyQAnswer>,
    nextHistory: string[]
  ) => {
    setTwentyQAnswers(nextAnswers);
    setTwentyQHistory(nextHistory);
    saveScopedTwentyQ(scopeKey, { answers: nextAnswers, history: nextHistory });
    onTwentyQChange?.(Object.keys(nextAnswers).length);
  };

  const idealCardOrder = useMemo(
    () =>
      computeIdealCardOrder(
        brainstormCards,
        ideaOrderMode === 'active' ? activeStyleId : undefined
      ),
    [brainstormCards, ideaOrderMode, activeStyleId]
  );

  const idealRankById = useMemo(() => {
    const map = new Map<string, number>();
    idealCardOrder.orderedCards.forEach((c, idx) => map.set(c.id, idx + 1));
    return map;
  }, [idealCardOrder]);

  const effectiveStyleForPrompts: WritingStyleId =
    ideaOrderMode === 'active' ? activeStyleId : idealCardOrder.schemeId;

  const brainstormPrompts = useMemo(
    () =>
      generateBrainstormPrompts(
        brainstormTopic || currentTitle,
        effectiveStyleForPrompts,
        brainstormCards,
        report.issues
      ),
    [brainstormTopic, currentTitle, effectiveStyleForPrompts, brainstormCards, report.issues]
  );

  const schemeSuggestion = useMemo(
    () => suggestSchemeFromCards(brainstormCards),
    [brainstormCards]
  );

  const hasCompassData = Boolean(
    config.compass.problem.trim() ||
      config.compass.researchQuestion.trim() ||
      config.compass.generalObjective.trim() ||
      config.compass.hypothesis.trim()
  );

  const handleAddIdeaCard = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = ideaText.trim();
    if (!trimmed) return;
    const card: BrainstormCard = {
      id: `idea_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: ideaCategory,
      text: trimmed,
      createdAt: Date.now(),
    };
    persistBrainstorm(brainstormTopic, [...brainstormCards, card]);
    setIdeaText('');
  };

  const handleMoveIdeaCard = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= brainstormCards.length) return;
    const next = [...brainstormCards];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    persistBrainstorm(brainstormTopic, next);
  };

  const handleRemoveIdeaCard = (id: string) => {
    persistBrainstorm(
      brainstormTopic,
      brainstormCards.filter((c) => c.id !== id)
    );
  };

  const handleClearBoard = () => {
    persistBrainstorm(brainstormTopic, []);
  };

  const handleApplyIdealOrder = () => {
    persistBrainstorm(brainstormTopic, idealCardOrder.orderedCards);
  };

  const handleBuildBrainstormDraft = () => {
    if (brainstormCards.length === 0) return;
    const draft = buildDraftFromBrainstorm(
      brainstormTopic || currentTitle,
      brainstormCards,
      ideaOrderMode === 'active' ? activeStyleId : undefined
    );
    onApplySchemeHtml(draft.title, draft.html);
  };

  const handleSendIdeasToSchemeBuilder = () => {
    const targetSchemeId =
      ideaOrderMode === 'active'
        ? styleIdToSchemeId(activeStyleId)
        : schemeSuggestion.schemeId;
    const mapped = mapBrainstormCardsToSchemeFields(
      brainstormTopic || currentTitle,
      brainstormCards,
      targetSchemeId
    );
    saveScopedSchemeValues(scopeKey, {
      schemeId: targetSchemeId,
      values: mapped,
    });
    onSchemePreselected?.(targetSchemeId);
    onNavigate('estacao-3');
  };

  const handleImportFromCompass = () => {
    const imported = buildBrainstormFromCompass(
      config.compass,
      brainstormCards,
      uiLocale
    );
    const nextTopic = brainstormTopic.trim() ? brainstormTopic : imported.topic;
    persistBrainstorm(nextTopic, [...brainstormCards, ...imported.cardsToAdd]);
  };

  // 20Q Evaluation
  const twentyQResult = useMemo(
    () => evaluateTwentyQ(twentyQAnswers),
    [twentyQAnswers]
  );
  const nextQuestion = useMemo(
    () => pickNextTwentyQQuestion(twentyQAnswers),
    [twentyQAnswers]
  );

  const handleAnswerTwentyQ = (questionId: string, answer: TwentyQAnswer) => {
    const nextAnswers = { ...twentyQAnswers, [questionId]: answer };
    const nextHistory = [...twentyQHistory, questionId];
    persistTwentyQ(nextAnswers, nextHistory);
  };

  const handleUndoTwentyQ = () => {
    if (twentyQHistory.length === 0) return;
    const lastId = twentyQHistory[twentyQHistory.length - 1];
    const nextAnswers = { ...twentyQAnswers };
    delete nextAnswers[lastId];
    persistTwentyQ(nextAnswers, twentyQHistory.slice(0, -1));
  };

  const handleResetTwentyQ = () => {
    persistTwentyQ({}, []);
  };

  const handleOpenInWorkshop = (targetId: TwentyQTargetId) => {
    const targetSchemeId =
      targetId === 'piramide-invertida' ? 'piramide-invertida' : targetId;
    saveScopedSchemeValues(scopeKey, {
      schemeId: targetSchemeId,
      values: {
        title: currentTitle || config.compass.topicSetup?.delimitedTopic || '',
      },
    });
    onSchemePreselected?.(targetSchemeId);
    onNavigate('estacao-3');
  };

  return (
    <>
      {/* Brainstorm Specialist Drawer */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowBrainstorm((v) => !v)}
          aria-expanded={showBrainstorm}
          data-testid="drawer-brainstorm-toggle"
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>
              {isGuided
                ? pick('Mural de ideias', 'Idea board')
                : pick('Mural de Ideias (Brainstorm guiado)', 'Idea Board (Guided brainstorm)')}
              {brainstormCards.length > 0 ? ` (${brainstormCards.length})` : ''}
            </span>
          </span>
          {showBrainstorm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showBrainstorm && (
          <div
            className="p-2.5 border-t"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            <BrainstormPanel
              useWideGrid={false}
              currentTitle={currentTitle}
              brainstormTopic={brainstormTopic}
              setBrainstormTopic={(next) => persistBrainstorm(next, brainstormCards)}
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
              brainstormSchemeReason={schemeSuggestion.reason}
              onAddIdeaCard={handleAddIdeaCard}
              onMoveIdeaCard={handleMoveIdeaCard}
              onRemoveIdeaCard={handleRemoveIdeaCard}
              onClearBoard={handleClearBoard}
              onApplyIdealOrder={handleApplyIdealOrder}
              onBuildBrainstormDraft={handleBuildBrainstormDraft}
              onSendIdeasToSchemeBuilder={handleSendIdeasToSchemeBuilder}
              hasCompassData={hasCompassData}
              onImportFromCompass={handleImportFromCompass}
            />
          </div>
        )}
      </div>

      {/* 20Q Structure Diagnosis Drawer */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowTwentyQ((v) => !v)}
          aria-expanded={showTwentyQ}
          data-testid="drawer-20q-toggle"
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>
              {isGuided
                ? pick('Ajuda para escolher a estrutura', 'Help choosing a structure')
                : pick('Descobrir estrutura ideal (Diagnóstico 20Q)', 'Find best structure (20Q diagnosis)')}
              {twentyQResult.answeredCount > 0 ? ` (${twentyQResult.answeredCount})` : ''}
            </span>
          </span>
          {showTwentyQ ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showTwentyQ && (
          <div
            className="p-2.5 border-t"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}
          >
            <TwentyQPanel
              useWideGrid={false}
              experienceLevel={experienceLevel}
              answeredCount={twentyQResult.answeredCount}
              hasHistory={twentyQHistory.length > 0}
              nextQuestion={nextQuestion}
              candidates={twentyQResult.candidates}
              onAnswer={handleAnswerTwentyQ}
              onUndo={handleUndoTwentyQ}
              onReset={handleResetTwentyQ}
              onApplyTarget={onApplyTwentyQTarget}
              onOpenInWorkshop={handleOpenInWorkshop}
            />
          </div>
        )}
      </div>
    </>
  );
};
