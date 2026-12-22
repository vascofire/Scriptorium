import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Lightbulb,
  RefreshCw,
} from 'lucide-react';
import { KNOWLEDGE_AREAS } from '../../data/mentorGuideData';
import type {
  AssistantExperienceLevel,
  FeasibilityCheckKey,
  KnowledgeAreaId,
  MethodologyId,
  ProjectConfig,
  TopicSetup,
} from '../../types/editor';
import {
  composeDelimitedTopic,
  getViabilityAlternatives,
  validateTopicSetup,
  type FieldValidationHint,
} from '../../utils/mentorValidators';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { AiSuggestCard } from './AiSuggestCard';
import { GlossaryPopover } from './GlossaryPopover';
import { WeakStrongExamplesCard } from './WeakStrongExamplesCard';

interface TopicSetupCardProps {
  config: ProjectConfig;
  isAcademic: boolean;
  experienceLevel: AssistantExperienceLevel;
  currentTitle: string;
  forceExpandedSignal?: number;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onUpdateDocumentTitle?: (title: string) => void;
  onAdvanceToProblem?: () => void;
  className?: string;
}

const FEASIBILITY_ITEMS: Array<{
  key: FeasibilityCheckKey;
  labelPt: string;
  labelEn: string;
  hintPt: string;
  hintEn: string;
}> = [
  {
    key: 'accessData',
    labelPt: 'Tenho acesso a dados, pessoas ou fontes reais?',
    labelEn: 'Do I have access to real data, people, or sources?',
    hintPt: 'Sem acesso direto, prefira revisão bibliográfica ou documentos públicos.',
    hintEn: 'Without direct access, prefer a literature review or public records.',
  },
  {
    key: 'fitsDeadline',
    labelPt: 'Consigo concluir dentro do prazo disponível?',
    labelEn: 'Can I finish within my available deadline?',
    hintPt: 'Reduza o número de casos, locais ou meses analisados se o tempo for curto.',
    hintEn: 'Narrow the number of cases, sites, or months if time is tight.',
  },
  {
    key: 'enoughLiterature',
    labelPt: 'Existem artigos ou livros suficientes para citar?',
    labelEn: 'Is there enough published literature to cite?',
    hintPt: 'Se for muito raro localmente, apoie-se em conceitos próximos ou estudo exploratório.',
    hintEn: 'If locally rare, draw on adjacent concepts or an exploratory study.',
  },
  {
    key: 'isEthical',
    labelPt: 'É ético e seguro para mim e para os participantes?',
    labelEn: 'Is it ethical and safe for me and participants?',
    hintPt: 'Temas sensíveis ou menores exigem autorização ética prévia ou dados anonimizados.',
    hintEn: 'Sensitive groups require prior ethics approval or anonymized open data.',
  },
];

export const ValidationHintsList: React.FC<{ hints: FieldValidationHint[] }> = ({ hints }) => {
  if (!hints.length) return null;
  return (
    <ul className="space-y-1 mt-1" aria-live="polite">
      {hints.map((hint, idx) => {
        const isOk = hint.level === 'ok';
        const isWarn = hint.level === 'warn';
        return (
          <li
            key={idx}
            className="flex items-start gap-1.5 text-[13.5px] leading-snug"
            style={{
              color: isOk
                ? 'var(--ok-ink)'
                : isWarn
                ? 'var(--warn-ink)'
                : 'var(--text-muted)',
            }}
          >
            {isOk ? (
              <CheckCircle2 className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
            ) : isWarn ? (
              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Info className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{hint.message}</span>
          </li>
        );
      })}
    </ul>
  );
};

export const TopicSetupCard: React.FC<TopicSetupCardProps> = ({
  config,
  isAcademic,
  experienceLevel,
  currentTitle,
  forceExpandedSignal = 0,
  inputRef,
  onChangeConfig,
  onUpdateDocumentTitle,
  onAdvanceToProblem,
  className = '',
}) => {
  const { uiLocale, pick } = useUiLocale();
  const isBeginner = experienceLevel === 'iniciante';
  const [expanded, setExpanded] = useState<boolean>(isBeginner);
  const [appliedTitleFeedback, setAppliedTitleFeedback] = useState(false);

  useEffect(() => {
    setExpanded(isBeginner);
  }, [isBeginner]);

  useEffect(() => {
    if (forceExpandedSignal > 0) {
      setExpanded(true);
    }
  }, [forceExpandedSignal]);

  const setup: TopicSetup = config.compass.topicSetup || {};
  const areaId: KnowledgeAreaId = setup.areaId || 'educacao';
  const composed = composeDelimitedTopic(setup, uiLocale);
  const effectiveTopic = (setup.delimitedTopic ?? composed).trim();
  const report = validateTopicSetup(setup, config.mode, uiLocale);
  const alternatives = getViabilityAlternatives(setup.feasibilityChecks);

  const patchSetup = (patch: Partial<TopicSetup>) => {
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        topicSetup: {
          ...(prev.compass.topicSetup || {}),
          ...patch,
        },
      },
    }));
  };

  const setFeasibility = (key: FeasibilityCheckKey, value: boolean) => {
    patchSetup({
      feasibilityChecks: {
        ...(setup.feasibilityChecks || {}),
        [key]: value,
      },
    });
  };

  const handleApplyAsTitle = () => {
    const finalText = (setup.delimitedTopic || composed || setup.broadInterest || '').trim();
    if (!finalText) return;
    patchSetup({ delimitedTopic: finalText });
    if (onUpdateDocumentTitle && (!currentTitle.trim() || currentTitle !== finalText)) {
      onUpdateDocumentTitle(finalText);
    }
    setAppliedTitleFeedback(true);
    window.setTimeout(() => setAppliedTitleFeedback(false), 1800);
    onAdvanceToProblem?.();
  };

  const handleSwitchMethodology = (methodologyId: MethodologyId, altTitle: string) => {
    onChangeConfig((prev) => ({
      ...prev,
      methodology: methodologyId,
      selectedTechniqueId: undefined,
      compass: {
        ...prev.compass,
        topicSetup: {
          ...(prev.compass.topicSetup || {}),
          chosenApproach: altTitle,
        },
      },
    }));
  };

  return (
    <section
      aria-label={pick('Passo 0: Tema e Viabilidade', 'Step 0: Topic and Feasibility')}
      className={`rounded-lg border overflow-hidden ${className}`}
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <div className="min-w-0 flex items-center gap-1.5">
          <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[var(--text-ink)] truncate">
            {isAcademic
              ? pick('Passo 0 · Tema & Viabilidade', 'Step 0 · Topic & Feasibility')
              : pick('Passo 0 · Ângulo & Público', 'Step 0 · Angle & Audience')}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className="font-code text-[13.5px] font-semibold tabular-nums"
            style={{ color: report.isReady ? 'var(--ok-ink)' : 'var(--accent-ink)' }}
          >
            {report.score}%
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
          )}
        </div>
      </button>

      {expanded && (
        <div
          className="px-3 pb-3 pt-2 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {isBeginner && (
            <p className="text-[14px] text-[var(--text-muted)] leading-snug">
              {isAcademic
                ? pick(
                    'Transforme uma ideia ampla num tema concreto e possível de concluir. Basta preencher os recortes abaixo.',
                    'Turn a broad idea into a concrete topic you can finish. Fill in the scoping fields below.'
                  )
                : pick(
                    'Defina claramente o ângulo, quem vai ler e o tom desejado antes de começar a escrever.',
                    'Clarify your angle, target reader, and desired tone before you start drafting.'
                  )}
            </p>
          )}

          {/* Area Selector */}
          {isAcademic && (
            <div>
              <div className="flex items-center gap-1 mb-1">
                <span className="text-[13.5px] font-medium text-[var(--text-subtle)]">
                  {pick('Área do conhecimento', 'Field of study')}
                </span>
              </div>
              <div className="flex flex-wrap gap-1" role="group" aria-label={pick('Área do conhecimento', 'Field of study')}>
                {KNOWLEDGE_AREAS.map((area) => {
                  const active = areaId === area.id;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => patchSetup({ areaId: area.id })}
                      className="px-2 py-0.5 rounded border text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                        borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        color: active ? '#FFFFFF' : 'var(--text-muted)',
                      }}
                    >
                      {uiLocale === 'en' ? area.shortEn : area.shortPt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Broad Interest */}
          <div>
            <label
              htmlFor="topicBroadInterestInput"
              className="flex items-center gap-1 text-[14px] font-medium text-[var(--text-ink)] mb-0.5"
            >
              <span>
                {isAcademic
                  ? pick('Sobre o que gostaria de escrever? (ideia inicial)', 'What do you want to write about? (initial idea)')
                  : pick('Tema ou ângulo principal', 'Central topic or angle')}
              </span>
            </label>
            <input
              id="topicBroadInterestInput"
              ref={inputRef}
              type="text"
              value={setup.broadInterest || ''}
              onChange={(e) => patchSetup({ broadInterest: e.target.value })}
              placeholder={
                isAcademic
                  ? pick('Ex.: Saúde mental, tecnologia na escola, gestão de pequenas empresas…', 'E.g., Mental health, edtech, small business management…')
                  : pick('Ex.: Como organizar rotinas de estudo em casa', 'E.g., How to structure study routines at home')
              }
              className="w-full p-1.5 rounded border text-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>

          {!isAcademic ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="topicAudienceInput"
                  className="block text-[13.5px] font-medium text-[var(--text-subtle)] mb-0.5"
                >
                  {pick('Público-alvo', 'Target audience')}
                </label>
                <input
                  id="topicAudienceInput"
                  type="text"
                  value={setup.targetAudience || ''}
                  onChange={(e) => patchSetup({ targetAudience: e.target.value })}
                  placeholder={pick('Ex.: Estudantes universitários', 'E.g., University students')}
                  className="w-full p-1.5 rounded border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor="topicToneInput"
                  className="block text-[13.5px] font-medium text-[var(--text-subtle)] mb-0.5"
                >
                  {pick('Tom desejado', 'Desired tone')}
                </label>
                <input
                  id="topicToneInput"
                  type="text"
                  value={setup.tone || ''}
                  onChange={(e) => patchSetup({ tone: e.target.value })}
                  placeholder={pick('Ex.: Didático, direto, conversacional', 'E.g., Practical, direct, conversational')}
                  className="w-full p-1.5 rounded border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </div>
            </div>
          ) : (
            <>
              {/* 4 Scoping Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="topicScopeWhat"
                    className="block text-[13.5px] font-medium text-[var(--text-subtle)] mb-0.5"
                  >
                    {pick('O quê? (fenómeno ou foco)', 'What? (phenomenon or focus)')}
                  </label>
                  <input
                    id="topicScopeWhat"
                    type="text"
                    value={setup.scopeWhat || ''}
                    onChange={(e) => {
                      const next = { ...setup, scopeWhat: e.target.value };
                      patchSetup({
                        scopeWhat: e.target.value,
                        delimitedTopic: composeDelimitedTopic(next, uiLocale),
                      });
                    }}
                    placeholder={pick('Ex.: Esgotamento profissional', 'E.g., Burnout factors')}
                    className="w-full p-1.5 rounded border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="topicScopeWho"
                    className="block text-[13.5px] font-medium text-[var(--text-subtle)] mb-0.5"
                  >
                    {pick('Quem / Qual contexto?', 'Who / Which group?')}
                  </label>
                  <input
                    id="topicScopeWho"
                    type="text"
                    value={setup.scopeWho || ''}
                    onChange={(e) => {
                      const next = { ...setup, scopeWho: e.target.value };
                      patchSetup({
                        scopeWho: e.target.value,
                        delimitedTopic: composeDelimitedTopic(next, uiLocale),
                      });
                    }}
                    placeholder={pick('Ex.: Enfermeiros de urgência', 'E.g., Emergency nurses')}
                    className="w-full p-1.5 rounded border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="topicScopeWhere"
                    className="block text-[13.5px] font-medium text-[var(--text-subtle)] mb-0.5"
                  >
                    {pick('Onde? (local ou base)', 'Where? (setting or region)')}
                  </label>
                  <input
                    id="topicScopeWhere"
                    type="text"
                    value={setup.scopeWhere || ''}
                    onChange={(e) => {
                      const next = { ...setup, scopeWhere: e.target.value };
                      patchSetup({
                        scopeWhere: e.target.value,
                        delimitedTopic: composeDelimitedTopic(next, uiLocale),
                      });
                    }}
                    placeholder={pick('Ex.: Hospital público em Luanda', 'E.g., Public hospital in Lisbon')}
                    className="w-full p-1.5 rounded border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="topicScopeWhen"
                    className="block text-[13.5px] font-medium text-[var(--text-subtle)] mb-0.5"
                  >
                    {pick('Quando? (período)', 'When? (timeframe)')}
                  </label>
                  <input
                    id="topicScopeWhen"
                    type="text"
                    value={setup.scopeWhen || ''}
                    onChange={(e) => {
                      const next = { ...setup, scopeWhen: e.target.value };
                      patchSetup({
                        scopeWhen: e.target.value,
                        delimitedTopic: composeDelimitedTopic(next, uiLocale),
                      });
                    }}
                    placeholder={pick('Ex.: 2024–2025', 'E.g., 2024–2025')}
                    className="w-full p-1.5 rounded border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
              </div>

              {/* Composed Editable Delimited Topic */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <label
                    htmlFor="topicDelimitedInput"
                    className="flex items-center gap-1 text-[14px] font-semibold text-[var(--text-ink)]"
                  >
                    <span>{pick('Tema delimitado (editável)', 'Delimited topic (editable)')}</span>
                    <GlossaryPopover termId="tema-delimitado" emphasize={isBeginner} />
                  </label>
                  {composed && setup.delimitedTopic !== composed && (
                    <button
                      type="button"
                      onClick={() => patchSetup({ delimitedTopic: composed })}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>{pick('Recompor', 'Recompose')}</span>
                    </button>
                  )}
                </div>
                <textarea
                  id="topicDelimitedInput"
                  rows={3}
                  value={setup.delimitedTopic ?? composed}
                  onChange={(e) => patchSetup({ delimitedTopic: e.target.value })}
                  placeholder={pick(
                    'A frase do tema delimitado aparece aqui — pode editá-la livremente.',
                    'Your delimited topic phrase appears here — feel free to edit it.'
                  )}
                  className="w-full p-1.5 rounded border text-sm font-medium leading-snug"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: report.isReady ? 'var(--ok-ink)' : 'var(--border-hairline)',
                  }}
                />
                <ValidationHintsList hints={report.hints} />
              </div>

              {/* Apply as Title & Advance */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!effectiveTopic}
                  onClick={handleApplyAsTitle}
                  className="px-2.5 py-1.5 rounded text-[14px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap hover:opacity-95"
                  style={{ backgroundColor: 'var(--accent-ink)' }}
                >
                  <span>
                    {appliedTitleFeedback
                      ? pick('Título atualizado!', 'Title updated!')
                      : pick('Usar como Título e avançar', 'Use as Title & continue')}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Weak vs Strong for Topic */}
              <WeakStrongExamplesCard
                field="topic"
                areaId={areaId}
                defaultOpen={isBeginner && !effectiveTopic}
                hasExistingValue={Boolean(effectiveTopic)}
                onSelectArea={(nextArea) => patchSetup({ areaId: nextArea })}
                onApplyTemplate={(template) => patchSetup({ delimitedTopic: template })}
              />

              {/* Feasibility Checklist */}
              <div
                className="p-2.5 rounded border space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="text-[14px] font-semibold text-[var(--text-ink)]">
                  {pick('Teste rápido de viabilidade (4 confirmações)', 'Quick feasibility check (4 items)')}
                </div>
                <div className="space-y-1.5">
                  {FEASIBILITY_ITEMS.map((item) => {
                    const value = setup.feasibilityChecks?.[item.key] ?? null;
                    return (
                      <div
                        key={item.key}
                        className="flex items-start justify-between gap-2 text-[13.5px]"
                      >
                        <div className="min-w-0">
                          <div className="text-[var(--text-ink)] leading-snug">
                            {uiLocale === 'en' ? item.labelEn : item.labelPt}
                          </div>
                          {isBeginner && (
                            <div className="text-[12.5px] text-[var(--text-subtle)] leading-tight">
                              {uiLocale === 'en' ? item.hintEn : item.hintPt}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0" role="group" aria-label={uiLocale === 'en' ? item.labelEn : item.labelPt}>
                          <button
                            type="button"
                            aria-pressed={value === true}
                            onClick={() => setFeasibility(item.key, true)}
                            className="px-2 py-0.5 rounded border text-[13px] font-medium cursor-pointer whitespace-nowrap"
                            style={{
                              backgroundColor: value === true ? 'var(--ok-ink)' : 'var(--bg-elevated)',
                              borderColor: value === true ? 'var(--ok-ink)' : 'var(--border-hairline)',
                              color: value === true ? '#FFFFFF' : 'var(--text-muted)',
                            }}
                          >
                            {pick('Sim', 'Yes')}
                          </button>
                          <button
                            type="button"
                            aria-pressed={value === false}
                            onClick={() => setFeasibility(item.key, false)}
                            className="px-2 py-0.5 rounded border text-[13px] font-medium cursor-pointer whitespace-nowrap"
                            style={{
                              backgroundColor: value === false ? 'var(--warn-ink)' : 'var(--bg-elevated)',
                              borderColor: value === false ? 'var(--warn-ink)' : 'var(--border-hairline)',
                              color: value === false ? '#FFFFFF' : 'var(--text-muted)',
                            }}
                          >
                            {pick('Não', 'No')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {alternatives.length > 0 && (
                  <div
                    className="pt-2 border-t space-y-1.5"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="text-[13.5px] font-semibold text-[var(--warn-ink)] flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        {pick('Alternativas imediatas recomendadas:', 'Recommended alternatives:')}
                      </span>
                    </div>
                    {alternatives.map((alt) => {
                      const title = uiLocale === 'en' ? alt.titleEn : alt.titlePt;
                      const isChosen = config.methodology === alt.suggestedMethodology;
                      return (
                        <div
                          key={alt.key}
                          className="p-2 rounded border space-y-1"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                            {title}
                          </div>
                          <p className="text-[13px] text-[var(--text-muted)] leading-snug">
                            {uiLocale === 'en' ? alt.reasonEn : alt.reasonPt}
                          </p>
                          <p className="text-[12.5px] text-[var(--text-subtle)] leading-snug">
                            {uiLocale === 'en' ? alt.tradeoffEn : alt.tradeoffPt}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleSwitchMethodology(alt.suggestedMethodology, title)}
                            className="px-2 py-0.5 rounded border text-[13px] font-semibold cursor-pointer whitespace-nowrap"
                            style={{
                              backgroundColor: isChosen ? 'var(--ok-ink)' : 'var(--bg-surface)',
                              borderColor: isChosen ? 'var(--ok-ink)' : 'var(--accent-ink)',
                              color: isChosen ? '#FFFFFF' : 'var(--accent-ink)',
                            }}
                          >
                            {isChosen
                              ? pick('Abordagem aplicada', 'Approach applied')
                              : pick('Aplicar esta abordagem', 'Switch to this approach')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <AiSuggestCard
                title={currentTitle || effectiveTopic}
                modeLabel={config.mode}
                objective={config.compass.generalObjective}
                excerptText={[
                  effectiveTopic,
                  setup.scopeWhat ? `O quê: ${setup.scopeWhat}` : '',
                  setup.scopeWho ? `Quem: ${setup.scopeWho}` : '',
                  setup.scopeWhere ? `Onde: ${setup.scopeWhere}` : '',
                  setup.scopeWhen ? `Quando: ${setup.scopeWhen}` : '',
                ]
                  .filter(Boolean)
                  .join('\n')}
                fullText={effectiveTopic}
                compactActionOnly="topic-refine"
                defaultOpen={false}
                headingLabel={pick('Tutor IA de Tema (Opcional)', 'Optional AI Topic Coach')}
                offlineHint={pick(
                  'Use o verificador local de delimitação e viabilidade acima (100% offline).',
                  'Use the local delimitation and feasibility checker above (100% offline).'
                )}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
};
