import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, Circle, Compass, Lock, Plus, Sparkles, Table2, Trash2, Wand2 } from 'lucide-react';
import {
  BLOOM_TAXONOMY_LEVELS,
  DEFAULT_METHODOLOGIES,
  DEFAULT_TIMELINE_STAGES,
  DEFAULT_WORK_MODES,
} from '../../data/academicCatalog';
import type {
  AssistantExperienceLevel,
  InstitutionProfile,
  KnowledgeAreaId,
  MethodologyId,
  ProjectConfig,
  TimelineStageItem,
} from '../../types/editor';
import {
  buildAcademicSkeletonHtml,
  buildResearchTimelineHtml,
  evaluateCompassDrift,
  prependBloomVerbToObjective,
  recommendMethodologyFromAnswers,
  type MethodTwentyQAnswers,
} from '../../utils/academicEngine';
import { getHypothesisGuidance, type CompassFocusField } from '../../utils/mentorEngine';
import {
  validateObjective,
  validateResearchQuestion,
} from '../../utils/mentorValidators';
import { SourceTag } from '../SourceTag';
import { AiSuggestCard } from './AiSuggestCard';
import { GlossaryPopover } from './GlossaryPopover';
import { JustificationAndVarsBlock } from './JustificationAndVarsBlock';
import { ModePedagogyCard } from './ModePedagogyCard';
import { PicoPccBuilderCard } from './PicoPccBuilderCard';
import { TopicSetupCard, ValidationHintsList } from './TopicSetupCard';
import { WeakStrongExamplesCard } from './WeakStrongExamplesCard';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { getLocalizedMethodology, getLocalizedWorkMode } from '../../utils/i18n';

interface CompassMethodPanelProps {
  config: ProjectConfig;
  activeProfile: InstitutionProfile;
  currentTitle: string;
  headings: string[];
  paragraphs: string[];
  expanded?: boolean;
  experienceLevel?: AssistantExperienceLevel;
  focusFieldTarget?: { field: CompassFocusField; signal: number } | null;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onApplySkeletonHtml: (title: string, html: string) => void;
  onInsertHtml?: (html: string) => void;
  onUpdateDocumentTitle?: (title: string) => void;
}

export const CompassMethodPanel: React.FC<CompassMethodPanelProps> = ({
  config,
  activeProfile,
  currentTitle,
  headings,
  paragraphs,
  expanded = false,
  experienceLevel = 'avancado',
  focusFieldTarget = null,
  onChangeConfig,
  onApplySkeletonHtml,
  onInsertHtml,
  onUpdateDocumentTitle,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const isBeginner = experienceLevel === 'iniciante';
  const [newObjText, setNewObjText] = useState('');
  const [selectedBloomId, setSelectedBloomId] = useState(BLOOM_TAXONOMY_LEVELS[3].id);
  const topicRef = useRef<HTMLInputElement | null>(null);
  const problemRef = useRef<HTMLTextAreaElement | null>(null);
  const questionRef = useRef<HTMLInputElement | null>(null);
  const hypothesisRef = useRef<HTMLTextAreaElement | null>(null);
  const generalObjectiveRef = useRef<HTMLInputElement | null>(null);
  const objInputRef = useRef<HTMLInputElement | null>(null);
  const [mAnswers, setMAnswers] = useState<MethodTwentyQAnswers>({});
  const [showMethodRouter, setShowMethodRouter] = useState(false);

  useEffect(() => {
    if (!focusFieldTarget) return;
    if (focusFieldTarget.field === 'topic') {
      window.setTimeout(() => {
        topicRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        topicRef.current?.focus();
      }, 60);
      return;
    }
    const map: Record<CompassFocusField, HTMLElement | null> = {
      topic: topicRef.current,
      problem: problemRef.current,
      question: questionRef.current,
      hypothesis: hypothesisRef.current,
      objective: generalObjectiveRef.current,
    };
    const el = map[focusFieldTarget.field];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  }, [focusFieldTarget]);

  const rawModeDef = DEFAULT_WORK_MODES.find((m) => m.id === config.mode) || DEFAULT_WORK_MODES[0];
  const modeDef = {
    ...rawModeDef,
    ...getLocalizedWorkMode(uiLocale, rawModeDef.id, rawModeDef),
  };
  const rawMethodDef =
    DEFAULT_METHODOLOGIES.find((m) => m.id === config.methodology) || DEFAULT_METHODOLOGIES[0];
  const methodDef = {
    ...rawMethodDef,
    ...getLocalizedMethodology(uiLocale, rawMethodDef.id, rawMethodDef),
  };
  const drift = evaluateCompassDrift(config.compass, headings, paragraphs, '', config.mode);
  const hypGuidance = getHypothesisGuidance(config.methodology, uiLocale);
  const rec = recommendMethodologyFromAnswers(mAnswers);

  const hasProblem = Boolean(config.compass.problem.trim());
  const hasQuestion = Boolean(config.compass.researchQuestion.trim());
  const hasHypothesis = Boolean(config.compass.hypothesis.trim());
  const hypothesisSatisfied = hasHypothesis || hypGuidance.necessity === 'optional';
  const hasObjectivesReady =
    Boolean(config.compass.generalObjective.trim()) &&
    config.compass.specificObjectives.length > 0;
  const compassReadyCount = [
    hasProblem,
    hasQuestion,
    hypothesisSatisfied,
    hasObjectivesReady,
  ].filter(Boolean).length;
  const allCompassReady = compassReadyCount === 4;
  const activeBloom =
    BLOOM_TAXONOMY_LEVELS.find((b) => b.id === selectedBloomId) || BLOOM_TAXONOMY_LEVELS[0];
  const timelineStages: TimelineStageItem[] =
    config.compass.timeline && config.compass.timeline.length > 0
      ? config.compass.timeline
      : DEFAULT_TIMELINE_STAGES;

  const updateTimelineStages = (updater: (stages: TimelineStageItem[]) => TimelineStageItem[]) => {
    onChangeConfig((prev) => {
      const current =
        prev.compass.timeline && prev.compass.timeline.length > 0
          ? prev.compass.timeline
          : DEFAULT_TIMELINE_STAGES;
      return {
        ...prev,
        compass: {
          ...prev.compass,
          timeline: updater(current),
        },
      };
    });
  };

  const addObjective = () => {
    const txt = newObjText.trim();
    if (!txt) return;
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        specificObjectives: [
          ...prev.compass.specificObjectives,
          { id: `obj-${Date.now()}`, text: txt, bloomLevel: activeBloom.level },
        ],
      },
    }));
    setNewObjText('');
  };

  const availableTechniques = methodDef.analysisTechniques || [];
  const activeTechnique =
    availableTechniques.find((t) => t.id === config.selectedTechniqueId) || null;

  const handleGenerateSkeleton = () => {
    const title = currentTitle || `${modeDef.name}: ${pick('Investigação', 'Research')}`;
    const html = buildAcademicSkeletonHtml({
      title,
      modeId: config.mode,
      methodologyId: config.methodology,
      compass: config.compass,
      selectedTechniqueId: activeTechnique?.id,
    });
    onApplySkeletonHtml(title, html);
  };

  const areaId: KnowledgeAreaId = config.compass.topicSetup?.areaId || 'educacao';
  const questionValidation = validateResearchQuestion(config.compass.researchQuestion, uiLocale);
  const objectiveValidation = validateObjective(config.compass.generalObjective, true, uiLocale);

  const handleSelectArea = (nextArea: KnowledgeAreaId) => {
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        topicSetup: {
          ...(prev.compass.topicSetup || {}),
          areaId: nextArea,
        },
      },
    }));
  };

  return (
    <div className={expanded ? 'grid grid-cols-1 lg:grid-cols-2 gap-5 items-start text-sm' : 'space-y-4 text-sm'}>
      {/* Step 0: Topic & Feasibility Setup Card */}
      <TopicSetupCard
        config={config}
        isAcademic={modeDef.isAcademic}
        experienceLevel={experienceLevel}
        currentTitle={currentTitle}
        forceExpandedSignal={focusFieldTarget?.field === 'topic' ? focusFieldTarget.signal : 0}
        inputRef={topicRef}
        onChangeConfig={onChangeConfig}
        onUpdateDocumentTitle={onUpdateDocumentTitle}
        onAdvanceToProblem={() => {
          problemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          problemRef.current?.focus();
        }}
        className="lg:col-span-2"
      />

      <div className="lg:col-span-2">
        <ModePedagogyCard
          modeId={config.mode}
          defaultOpen={
            isBeginner && !['monografia', 'dissertacao', 'tese'].includes(config.mode)
          }
        />
      </div>

      {/* Mode & Methodology Selector */}
      <div
        className="p-3 rounded-lg border space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold flex items-center gap-1.5 min-w-0">
            <Compass className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
            <span className="leading-tight">{pick('Modo do Documento & Desenho Científico', 'Document Mode & Research Design')}</span>
          </span>
          <span className="text-[14px] font-medium text-[var(--accent-ink)] whitespace-nowrap shrink-0 tabular-nums">
            {pick('Alinhamento', 'Alignment')} {drift.overallScore}%
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[14px] text-[var(--text-subtle)]">
              {pick('Género / Modo do Documento', 'Document Genre / Mode')}
            </span>
            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--text-subtle)]">
              <Lock className="w-2.5 h-2.5 text-[var(--accent-ink)]" aria-hidden="true" />
              <span>{pick('Fixo na criação', 'Locked at creation')}</span>
            </span>
          </div>
          <div
            className="w-full px-2.5 py-1.5 rounded border text-sm font-medium text-[var(--text-ink)]"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            {modeDef.name}
          </div>
          <p className="text-[14px] text-[var(--text-muted)] mt-1">{modeDef.description}</p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[14px] text-[var(--text-subtle)] inline-flex items-center gap-1">
              <span>{pick('Metodologia', 'Methodology')} ({methodDef.reportingGuidelineName})</span>
              {methodDef.id === 'design-science' && <GlossaryPopover termId="dsrm" emphasize={isBeginner} />}
              {(methodDef.id === 'revisao-sistematica' || methodDef.id === 'revisao-escopo') && (
                <GlossaryPopover termId="prisma" emphasize={isBeginner} />
              )}
            </label>
            <button
              type="button"
              onClick={() => setShowMethodRouter((v) => !v)}
              className="text-[14px] text-[var(--accent-ink)] hover:underline cursor-pointer"
            >
              {showMethodRouter ? pick('Fechar guia', 'Close guide') : pick('Ajudar a escolher', 'Help me choose')}
            </button>
          </div>
          <select
            value={config.methodology}
            onChange={(e) =>
              onChangeConfig((prev) => ({
                ...prev,
                methodology: e.target.value as MethodologyId,
                selectedTechniqueId: undefined,
              }))
            }
            className="w-full p-1.5 rounded border text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            {DEFAULT_METHODOLOGIES.map((m) => (
              <option key={m.id} value={m.id}>
                {getLocalizedMethodology(uiLocale, m.id, m).name}
              </option>
            ))}
          </select>
          <p className="text-[14px] text-[var(--text-muted)] mt-1">
            {methodDef.summary}{' '}
            <span className="text-[13px] text-[var(--text-subtle)]">
              (<SourceTag src={methodDef.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />)
            </span>
          </p>
        </div>

        {availableTechniques.length > 0 && (
          <div
            className="p-2.5 rounded border space-y-2"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="analysisTechniqueSelect"
                className="text-[14px] font-semibold text-[var(--text-ink)]"
              >
                {pick('Técnica de Análise / Sub-framework', 'Analysis Technique / Sub-framework')}
              </label>
              <span className="text-[13px] text-[var(--text-subtle)]">
                {availableTechniques.length} {pick('opções', 'options')}
              </span>
            </div>
            <select
              id="analysisTechniqueSelect"
              value={activeTechnique?.id || ''}
              onChange={(e) =>
                onChangeConfig((prev) => ({
                  ...prev,
                  selectedTechniqueId: e.target.value || undefined,
                }))
              }
              className="w-full p-1.5 rounded border text-sm cursor-pointer"
              style={{ backgroundColor: 'var(--bg-paper)', borderColor: 'var(--border-hairline)' }}
            >
              <option value="">
                {pick('— Técnica geral da metodologia —', '— General methodology workflow —')}
              </option>
              {availableTechniques.map((tech) => (
                <option key={tech.id} value={tech.id}>
                  {tech.name}
                </option>
              ))}
            </select>

            {activeTechnique && (
              <div className="space-y-1.5 pt-0.5">
                <p className="text-[14px] text-[var(--text-muted)] leading-snug">
                  {activeTechnique.summary}
                </p>
                <ol className="space-y-1 text-[13.5px] text-[var(--text-ink)] pl-1">
                  {activeTechnique.stages.map((stage, sIdx) => (
                    <li
                      key={sIdx}
                      className="p-1.5 rounded border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {stage}
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[13px] text-[var(--text-subtle)]">
                    <SourceTag src={activeTechnique.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
                  </span>
                  {onInsertHtml && (
                    <button
                      type="button"
                      onClick={() => {
                        const lis = activeTechnique.stages.map((st) => `<li>${st}</li>`).join('');
                        onInsertHtml(
                          `<h3>Técnica de Análise: ${activeTechnique.name}</h3><p><em>${activeTechnique.summary}</em></p><ul>${lis}</ul>`
                        );
                      }}
                      className="px-2 py-0.5 rounded border text-[13.5px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                      style={{ borderColor: 'var(--accent-ink)' }}
                    >
                      {pick('+ Inserir etapas na Metodologia', '+ Insert stages into Methodology')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {showMethodRouter && (
          <div
            className="p-2.5 rounded border space-y-2"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
          >
            <div className="font-semibold text-[14px]">{pick('Roteador Rápido de Metodologia', 'Quick Methodology Router')}</div>
            <div className="space-y-1.5">
              <div>
                <div className="text-[14px] mb-1">{pick('Finalidade principal:', 'Primary research goal:')}</div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['medir', pick('Medir / Testar', 'Measure / Test')],
                      ['compreender', pick('Compreender', 'Understand')],
                      ['construir', pick('Construir artefacto', 'Build artifact')],
                      ['sintetizar', pick('Revisar literatura', 'Review literature')],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMAnswers((a) => ({ ...a, goalType: val }))}
                      className="px-2 py-0.5 rounded border text-[14px] cursor-pointer"
                      style={{
                        backgroundColor:
                          mAnswers.goalType === val ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                        color: mAnswers.goalType === val ? '#FFFFFF' : 'var(--text-ink)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="flex items-center gap-1 text-[14px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mAnswers.hasIntervention === 'sim'}
                    onChange={(e) =>
                      setMAnswers((a) => ({
                        ...a,
                        hasIntervention: e.target.checked ? 'sim' : 'nao',
                      }))
                    }
                  />
                  {pick('Há intervenção controlada', 'Controlled intervention')}
                </label>
                <label className="flex items-center gap-1 text-[14px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mAnswers.boundedCase === 'sim'}
                    onChange={(e) =>
                      setMAnswers((a) => ({
                        ...a,
                        boundedCase: e.target.checked ? 'sim' : 'nao',
                      }))
                    }
                  />
                  {pick('Caso delimitado único/múltiplo', 'Single/multiple bounded case')}
                </label>
              </div>
              <div className="p-2 rounded bg-[var(--bg-elevated)] text-[14px]">
                <strong>{pick('Recomendação:', 'Recommendation:')}</strong> {rec.rationale}
                <button
                  type="button"
                  onClick={() => {
                    onChangeConfig((prev) => ({ ...prev, methodology: rec.methodologyId }));
                    setShowMethodRouter(false);
                  }}
                  className="ml-2 text-[var(--accent-ink)] font-semibold hover:underline cursor-pointer"
                >
                  {pick('Aplicar', 'Apply')}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <button
            type="button"
            onClick={handleGenerateSkeleton}
            className="w-full py-2 px-3 rounded font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-95"
            style={{
              backgroundColor: 'var(--accent-ink)',
              boxShadow:
                allCompassReady && headings.length < 2
                  ? '0 0 0 2px var(--accent-soft)'
                  : undefined,
            }}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>
              {headings.length >= 2
                ? pick('Substituir Esqueleto Guiado', 'Replace Guided Skeleton')
                : pick('Gerar Esqueleto Guiado', 'Generate Guided Skeleton')}{' '}
              ({modeDef.shortName} · {activeProfile.shortName})
            </span>
          </button>
          {allCompassReady && headings.length < 2 && (
            <div className="text-[13.5px] font-medium text-[var(--accent-ink)] text-center">
              {pick(
                'Bússola pronta (4/4) — gere o esqueleto para estruturar as secções no editor.',
                'Compass ready (4/4) — generate the skeleton to scaffold your sections.'
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bússola de Objetivos (Anti-Drift) */}
      <div
        className="p-3 rounded-lg border space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            {pick('Bússola de Investigação (Anti-Desvio)', 'Research Compass (Anti-Drift)')}
          </div>
          <span className="font-code text-[13.5px] font-semibold text-[var(--accent-ink)]">
            {compassReadyCount}/4
          </span>
        </div>

        {/* 4-step Compass Readiness Strip */}
        <div
          className={`${expanded ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'} grid gap-1 p-1 rounded border`}
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        >
          {(
            [
              {
                key: 'problem',
                label: pick('1. Problema', '1. Problem'),
                done: hasProblem,
                ref: problemRef,
              },
              {
                key: 'question',
                label: pick('2. Pergunta', '2. Question'),
                done: hasQuestion,
                ref: questionRef,
              },
              {
                key: 'hypothesis',
                label:
                  hypGuidance.necessity === 'proposition'
                    ? pick('3. Proposição', '3. Proposition')
                    : hypGuidance.necessity === 'optional'
                    ? pick('3. Pressuposto', '3. Assumption')
                    : pick('3. Hipótese', '3. Hypothesis'),
                done: hypothesisSatisfied,
                ref: hypothesisRef,
              },
              {
                key: 'objective',
                label: pick('4. Objetivos', '4. Objectives'),
                done: hasObjectivesReady,
                ref: generalObjectiveRef,
              },
            ] as const
          ).map((step) => (
            <button
              key={step.key}
              type="button"
              onClick={() => step.ref.current?.focus()}
              className="px-1.5 py-1 rounded text-[13px] font-medium flex items-center gap-1 truncate cursor-pointer hover:bg-[var(--bg-canvas)]"
              style={{
                color: step.done ? 'var(--ok-ink)' : 'var(--text-muted)',
              }}
              title={step.label}
            >
              {step.done ? (
                <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{step.label}</span>
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="compassProblemInput" className="flex items-center gap-1 text-[14px] font-medium mb-0.5">
            <span>{pick('1. Problema de Investigação', '1. Research Problem')}</span>
            <GlossaryPopover termId="problema" emphasize={isBeginner} />
          </label>
          {isBeginner && (
            <p className="text-[13.5px] text-[var(--text-muted)] leading-snug mb-1">
              {pick(
                'Explique em 1–2 frases a lacuna ou dificuldade real que motiva o estudo.',
                'State in 1–2 sentences the real-world gap or difficulty motivating your study.'
              )}
            </p>
          )}
          <textarea
            id="compassProblemInput"
            ref={problemRef}
            rows={2}
            value={config.compass.problem}
            onChange={(e) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, problem: e.target.value },
              }))
            }
            placeholder={pick('Qual lacuna ou tensão empírica motiva o trabalho?', 'What knowledge gap or empirical tension motivates this study?')}
            className="w-full p-1.5 rounded border text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
          <WeakStrongExamplesCard
            field="problem"
            areaId={areaId}
            defaultOpen={isBeginner && !hasProblem}
            hasExistingValue={hasProblem}
            onSelectArea={handleSelectArea}
            onApplyTemplate={(template) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, problem: template },
              }))
            }
          />
        </div>

        <div>
          <label htmlFor="compassQuestionInput" className="flex items-center gap-1 text-[14px] font-medium mb-0.5">
            <span>{pick('2. Pergunta de Partida', '2. Research Question')}</span>
            <GlossaryPopover termId="pergunta-de-partida" emphasize={isBeginner} />
          </label>
          {isBeginner && (
            <p className="text-[13.5px] text-[var(--text-muted)] leading-snug mb-1">
              {pick(
                'Escreva uma única pergunta aberta (ex.: «Como…», «Em que medida…») terminada em «?».',
                'Write one open question (e.g., "How…", "To what extent…") ending with "?".'
              )}
            </p>
          )}
          <input
            id="compassQuestionInput"
            ref={questionRef}
            type="text"
            value={config.compass.researchQuestion}
            onChange={(e) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, researchQuestion: e.target.value },
              }))
            }
            placeholder={pick('Em que medida...?', 'To what extent...?')}
            className="w-full p-1.5 rounded border text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
          {(isBeginner || config.compass.researchQuestion.trim().length > 0) && (
            <ValidationHintsList hints={questionValidation.hints} />
          )}
          <WeakStrongExamplesCard
            field="question"
            areaId={areaId}
            defaultOpen={isBeginner && hasProblem && !hasQuestion}
            hasExistingValue={hasQuestion}
            onSelectArea={handleSelectArea}
            onApplyTemplate={(template) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, researchQuestion: template },
              }))
            }
          />
          <div className="mt-1.5">
            <AiSuggestCard
              title={currentTitle}
              modeLabel={config.mode}
              objective={config.compass.generalObjective}
              excerptText={config.compass.researchQuestion}
              fullText={[config.compass.problem, config.compass.researchQuestion]
                .filter(Boolean)
                .join('\n')}
              compactActionOnly="question-check"
              defaultOpen={false}
              headingLabel={pick('Tutor IA de Pergunta (Opcional)', 'Optional AI Question Coach')}
              offlineHint={pick(
                'Use as dicas automáticas e os exemplos Fraco vs. Forte acima (100% offline).',
                'Use the automatic hints and Weak vs. Strong examples above (100% offline).'
              )}
            />
          </div>
        </div>

        {/* 3. Contextual Hypothesis / Proposition Framing (derived from Question, before Objectives/Methods) */}
        <div
          className="p-2 rounded border space-y-1.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor:
              hypGuidance.necessity !== 'optional' &&
              Boolean(config.compass.researchQuestion.trim()) &&
              !config.compass.hypothesis.trim()
                ? 'var(--accent-ink)'
                : 'var(--border-hairline)',
          }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-1.5">
            <label htmlFor="compassHypothesisInput" className="inline-flex items-center gap-1 text-[14px] font-semibold text-[var(--text-ink)]">
              <span>3. {hypGuidance.fieldLabel}</span>
              <GlossaryPopover termId="hipotese" emphasize={isBeginner} />
            </label>
            <span className="text-[13px] font-medium text-[var(--accent-ink)]">
              {hypGuidance.badgeText}
            </span>
          </div>
          <p className="text-[13.5px] text-[var(--text-muted)] leading-snug">
            {hypGuidance.whenAndWhy}
          </p>
          <textarea
            id="compassHypothesisInput"
            ref={hypothesisRef}
            rows={2}
            value={config.compass.hypothesis}
            onChange={(e) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, hypothesis: e.target.value },
              }))
            }
            placeholder={hypGuidance.placeholder}
            className="w-full p-1.5 rounded border text-sm"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!config.compass.hypothesis.trim() ? (
              <button
                type="button"
                onClick={() => {
                  onChangeConfig((p) => ({
                    ...p,
                    compass: { ...p.compass, hypothesis: hypGuidance.starterFormula },
                  }));
                  hypothesisRef.current?.focus();
                }}
                className="text-[13.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
              >
                {pick('+ Preencher fórmula base', '+ Use starter formula')}
              </button>
            ) : onInsertHtml ? (
              <button
                type="button"
                onClick={() =>
                  onInsertHtml(
                    `<p><strong>[${hypGuidance.skeletonPrefix}]</strong> ${config.compass.hypothesis.trim()}</p>`
                  )
                }
                className="text-[13.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
              >
                {pick('+ Inserir no cursor do editor', '+ Insert at editor cursor')}
              </button>
            ) : (
              <span />
            )}
          </div>
          <WeakStrongExamplesCard
            field="hypothesis"
            areaId={areaId}
            defaultOpen={false}
            hasExistingValue={hasHypothesis}
            onSelectArea={handleSelectArea}
            onApplyTemplate={(template) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, hypothesis: template },
              }))
            }
          />
          <JustificationAndVarsBlock
            hypothesisText={config.compass.hypothesis}
            methodologyId={config.methodology}
            onInsertHtml={onInsertHtml}
          />
        </div>

        <div>
          <label htmlFor="compassObjectiveInput" className="flex items-center gap-1 text-[14px] font-medium mb-0.5">
            <span>{pick('4. Objetivo Geral', '4. General Objective')}</span>
            <GlossaryPopover termId="objetivo-geral" emphasize={isBeginner} />
          </label>
          <input
            id="compassObjectiveInput"
            ref={generalObjectiveRef}
            type="text"
            value={config.compass.generalObjective}
            onChange={(e) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, generalObjective: e.target.value },
              }))
            }
            placeholder={pick('Analisar / Avaliar / Propor...', 'Analyze / Evaluate / Propose...')}
            className="w-full p-1.5 rounded border text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          />
          {(isBeginner || config.compass.generalObjective.trim().length > 0) && (
            <ValidationHintsList hints={objectiveValidation.hints} />
          )}
          <WeakStrongExamplesCard
            field="objective"
            areaId={areaId}
            defaultOpen={false}
            hasExistingValue={Boolean(config.compass.generalObjective.trim())}
            onSelectArea={handleSelectArea}
            onApplyTemplate={(template) =>
              onChangeConfig((p) => ({
                ...p,
                compass: { ...p.compass, generalObjective: template },
              }))
            }
          />
          <div className="mt-1.5">
            <AiSuggestCard
              title={currentTitle}
              modeLabel={config.mode}
              objective={config.compass.generalObjective}
              excerptText={[
                config.compass.researchQuestion ? `Pergunta: ${config.compass.researchQuestion}` : '',
                config.compass.generalObjective ? `Objetivo geral: ${config.compass.generalObjective}` : '',
              ]
                .filter(Boolean)
                .join('\n')}
              fullText={config.compass.generalObjective}
              compactActionOnly="objective-align"
              defaultOpen={false}
              headingLabel={pick('Tutor IA de Objetivos (Opcional)', 'Optional AI Objective Coach')}
              offlineHint={pick(
                'Use a Taxonomia de Bloom e o indicador de alinhamento da Bússola acima (100% offline).',
                'Use Bloom’s Taxonomy and the Compass alignment check above (100% offline).'
              )}
            />
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1 text-[14px] font-medium mb-1">
            <span>
              {pick('Objetivos Específicos', 'Specific Objectives')} ({drift.alignedObjectivesCount}/{drift.totalObjectivesCount} {pick('cobertos no texto', 'covered in text')})
            </span>
            <GlossaryPopover termId="objetivo-especifico" emphasize={isBeginner} />
          </label>
          <div className="space-y-1.5 mb-2">
            {config.compass.specificObjectives.map((obj, idx) => {
              const cov = drift.objectiveCoverage.find((c) => c.id === obj.id);
              return (
                <div
                  key={obj.id}
                  className="p-2 rounded border flex items-start justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: cov?.coveredInBody
                      ? 'var(--ok-ink)'
                      : 'var(--border-hairline)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium">
                      OE{idx + 1}. {obj.text}
                    </div>
                    <div className="text-[13px] text-[var(--text-subtle)]">
                      {cov?.coveredInBody
                        ? pick('Coberto no corpo do texto', 'Covered in document body')
                        : pick('Ainda sem evidência no texto', 'No evidence detected yet')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((p) => ({
                        ...p,
                        compass: {
                          ...p.compass,
                          specificObjectives: p.compass.specificObjectives.filter(
                            (o) => o.id !== obj.id
                          ),
                        },
                      }))
                    }
                    className="p-0.5 text-[var(--danger-ink)] cursor-pointer shrink-0"
                    title={pick('Remover objetivo', 'Remove objective')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Bloom Taxonomy helper for measurable objectives */}
          <div
            className="p-2 rounded border space-y-1.5 mb-2"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-0.5 text-[13.5px]">
              <div className="font-semibold text-[var(--accent-ink)]">
                {pick('Taxonomia de Bloom (verbos mensuráveis)', 'Bloom’s Taxonomy (measurable verbs)')}
              </div>
              <SourceTag src={activeBloom.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
            </div>
            <div className="flex flex-wrap gap-1">
              {BLOOM_TAXONOMY_LEVELS.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setSelectedBloomId(lvl.id)}
                  className="px-1.5 py-0.5 rounded border text-[13px] cursor-pointer"
                  style={{
                    backgroundColor:
                      lvl.id === selectedBloomId ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                    borderColor:
                      lvl.id === selectedBloomId ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: lvl.id === selectedBloomId ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  {lvl.level}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {activeBloom.verbs.map((verb) => (
                <button
                  key={verb}
                  type="button"
                  onClick={() => {
                    setNewObjText((prev) => prependBloomVerbToObjective(verb, prev));
                    objInputRef.current?.focus();
                  }}
                  className="px-2 py-0.5 rounded border text-[13.5px] font-medium cursor-pointer hover:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  + {verb}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-1.5">
            <input
              ref={objInputRef}
              type="text"
              value={newObjText}
              onChange={(e) => setNewObjText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addObjective();
                }
              }}
              placeholder={pick('Adicionar objetivo específico…', 'Add specific objective…')}
              className="flex-1 p-1.5 rounded border text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            />
            <button
              type="button"
              onClick={addObjective}
              className="px-2.5 py-1.5 rounded border cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
              title={pick('Adicionar', 'Add')}
              aria-label={pick('Adicionar objetivo específico', 'Add specific objective')}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Construtor Guiado PICO / PCC (Revisão Sistemática & Escopo) */}
      <PicoPccBuilderCard
        config={config}
        expanded={expanded}
        onChangeConfig={onChangeConfig}
        onInsertHtml={onInsertHtml}
        className="lg:col-span-2"
      />

      {/* Cronograma de Pesquisa (colapsado por defeito para manter foco no Norte) */}
      <details
        className="rounded-lg border overflow-hidden lg:col-span-2"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <summary className="px-3 py-2 font-semibold flex items-center justify-between gap-2 cursor-pointer select-none">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>{pick('Cronograma de Pesquisa', 'Research Timeline')}</span>
          </span>
          <span className="text-[13.5px] font-normal text-[var(--text-subtle)]">
            {timelineStages.length} {pick('etapas', 'stages')}
          </span>
        </summary>
        <div className="p-3 pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => onInsertHtml(buildResearchTimelineHtml(timelineStages))}
              className="px-2.5 py-1 rounded border text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer hover:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent-ink)',
              }}
            >
              <Table2 className="w-3 h-3" />
              <span>{pick('Inserir Cronograma no Documento', 'Insert Timeline into Document')}</span>
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {timelineStages.map((st, idx) => (
            <div
              key={st.id}
              className="p-2 rounded border space-y-1.5"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  aria-label={pick(`Etapa ${idx + 1} do cronograma`, `Timeline stage ${idx + 1}`)}
                  value={st.stage}
                  onChange={(e) =>
                    updateTimelineStages((arr) =>
                      arr.map((item) => (item.id === st.id ? { ...item, stage: e.target.value } : item))
                    )
                  }
                  placeholder={pick('Nome da etapa', 'Stage name')}
                  className="flex-1 min-w-0 p-1 rounded border text-[14px] font-medium"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
                <button
                  type="button"
                  aria-label={pick(`Remover etapa ${idx + 1}`, `Remove stage ${idx + 1}`)}
                  onClick={() =>
                    updateTimelineStages((arr) => arr.filter((item) => item.id !== st.id))
                  }
                  className="p-1 text-[var(--danger-ink)] cursor-pointer shrink-0"
                  title={pick('Remover etapa', 'Remove stage')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-12 gap-1.5">
                <input
                  type="text"
                  aria-label={pick(`Período da etapa ${idx + 1}`, `Stage ${idx + 1} period`)}
                  value={st.period}
                  onChange={(e) =>
                    updateTimelineStages((arr) =>
                      arr.map((item) => (item.id === st.id ? { ...item, period: e.target.value } : item))
                    )
                  }
                  placeholder={pick('Ex: Mês 1–2', 'E.g.: Month 1–2')}
                  className="col-span-3 p-1 rounded border text-[13.5px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
                <select
                  aria-label={pick(`Estado da etapa ${idx + 1}`, `Stage ${idx + 1} status`)}
                  value={st.status}
                  onChange={(e) =>
                    updateTimelineStages((arr) =>
                      arr.map((item) =>
                        item.id === st.id
                          ? { ...item, status: e.target.value as TimelineStageItem['status'] }
                          : item
                      )
                    )
                  }
                  className="col-span-4 p-1 rounded border text-[13.5px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                >
                  <option value="planeado">{pick('Planeado', 'Planned')}</option>
                  <option value="em-curso">{pick('Em curso', 'In progress')}</option>
                  <option value="concluido">{pick('Concluído', 'Completed')}</option>
                </select>
                <input
                  type="text"
                  aria-label={pick(`Entregável da etapa ${idx + 1}`, `Stage ${idx + 1} deliverable`)}
                  value={st.deliverable || ''}
                  onChange={(e) =>
                    updateTimelineStages((arr) =>
                      arr.map((item) =>
                        item.id === st.id ? { ...item, deliverable: e.target.value } : item
                      )
                    )
                  }
                  placeholder={pick('Entregável', 'Deliverable')}
                  className="col-span-5 p-1 rounded border text-[13.5px]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            updateTimelineStages((arr) => [
              ...arr,
              {
                id: `tl-${Date.now()}`,
                stage: pick('Nova etapa de investigação', 'New research stage'),
                period: pick('Mês —', 'Month —'),
                status: 'planeado',
                deliverable: '',
              },
            ])
          }
          className="px-2.5 py-1 rounded border text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Plus className="w-3 h-3" />
          <span>{pick('Adicionar etapa ao cronograma', 'Add timeline stage')}</span>
        </button>
        </div>
      </details>
    </div>
  );
};
