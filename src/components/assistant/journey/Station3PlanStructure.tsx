import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ClipboardList, Layers } from 'lucide-react';
import { DEFAULT_METHODOLOGIES } from '../../../data/academicCatalog';
import { DISSERTATION_SCHEMES } from '../../../data/editorialData';
import type {
  AssistantExperienceLevel,
  MethodologyId,
  ProjectConfig,
  SchemeId,
} from '../../../types/editor';
import {
  loadScopedBrainstorm,
  loadScopedSchemeValues,
  saveScopedSchemeValues,
} from '../../../utils/assistantStorage';
import {
  buildSchemeDraftHtml,
  mapBrainstormCardsToSchemeFields,
} from '../../../utils/writingAssistant';
import { mapCompassToSchemeFields } from '../../../utils/mentorEngine';
import { ChapterScaffoldCard } from '../ChapterScaffoldCard';
import { DataToolsBlock } from '../DataToolsBlock';
import { DataEthicsGuideCard } from '../MiniGuidesHub';
import { SchemesWorkshopPanel } from '../SchemesWorkshopPanel';
import {
  buildSchemeOutlineHintsHtml,
  shouldShowFieldInstrument,
  type JourneyStationId,
} from '../../../utils/journeyEngine';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import { StationShell } from './StationShell';

interface Station3PlanStructureProps {
  scopeKey: string;
  preselectedSchemeId?: string | null;
  config: ProjectConfig;
  experienceLevel: AssistantExperienceLevel;
  reviewReason?: string;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onApplySchemeHtml: (title: string, html: string) => void;
  onInsertHtml: (html: string) => void;
  onOpenInstrumentStudio: () => void;
  onUpstreamChange: (field: 'method') => void;
  onNavigate: (id: JourneyStationId) => void;
  onDismissReview?: () => void;
}

export const Station3PlanStructure: React.FC<Station3PlanStructureProps> = ({
  scopeKey,
  preselectedSchemeId,
  config,
  experienceLevel,
  reviewReason,
  onChangeConfig,
  onApplySchemeHtml,
  onInsertHtml,
  onOpenInstrumentStudio,
  onUpstreamChange,
  onNavigate,
  onDismissReview,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [selectedSchemeId, setSelectedSchemeId] = useState<SchemeId>(() => {
    const saved = loadScopedSchemeValues(scopeKey, 'esquema-1').schemeId;
    return DISSERTATION_SCHEMES.some((s) => s.id === saved) ? (saved as SchemeId) : 'esquema-1';
  });
  const [schemeValues, setSchemeValues] = useState<Record<string, string>>(
    () => loadScopedSchemeValues(scopeKey, 'esquema-1').values
  );
  const [showSchemeWorkshop, setShowSchemeWorkshop] = useState(false);
  const [showChapterHelper, setShowChapterHelper] = useState(false);
  const [showDataTools, setShowDataTools] = useState(false);

  useEffect(() => {
    const saved = loadScopedSchemeValues(scopeKey, 'esquema-1');
    const candidate = preselectedSchemeId || saved.schemeId;
    if (DISSERTATION_SCHEMES.some((s) => s.id === candidate)) {
      setSelectedSchemeId(candidate as SchemeId);
    }
    setSchemeValues(saved.values);
  }, [scopeKey, preselectedSchemeId]);

  const methodOptions = DEFAULT_METHODOLOGIES;
  const activeScheme =
    DISSERTATION_SCHEMES.find((s) => s.id === selectedSchemeId) || DISSERTATION_SCHEMES[0];

  const brainstormCards = loadScopedBrainstorm(scopeKey).cards;
  const hasCompassData = Boolean(
    config.compass.problem.trim() ||
      config.compass.researchQuestion.trim() ||
      config.compass.generalObjective.trim() ||
      config.compass.hypothesis.trim() ||
      config.compass.methodSummary.trim()
  );

  const handleSelectScheme = (nextId: SchemeId) => {
    setSelectedSchemeId(nextId);
    saveScopedSchemeValues(scopeKey, { schemeId: nextId, values: schemeValues });
  };

  const handleChangeFieldValue = (key: string, value: string) => {
    setSchemeValues((prev) => {
      const next = { ...prev, [key]: value };
      saveScopedSchemeValues(scopeKey, { schemeId: selectedSchemeId, values: next });
      return next;
    });
  };

  const handleImportFromBoard = () => {
    const mapped = mapBrainstormCardsToSchemeFields(
      config.compass.topicSetup?.delimitedTopic || '',
      brainstormCards,
      selectedSchemeId
    );
    const next = { ...schemeValues, ...mapped };
    setSchemeValues(next);
    saveScopedSchemeValues(scopeKey, { schemeId: selectedSchemeId, values: next });
  };

  const handleImportFromCompass = () => {
    const mapped = mapCompassToSchemeFields(
      config.compass,
      selectedSchemeId,
      config.compass.topicSetup?.delimitedTopic || ''
    );
    const next = { ...schemeValues, ...mapped };
    setSchemeValues(next);
    saveScopedSchemeValues(scopeKey, { schemeId: selectedSchemeId, values: next });
  };

  const handleGenerateOutlineWithHints = () => {
    const built = buildSchemeOutlineHintsHtml({
      title: config.compass.topicSetup?.delimitedTopic || '',
      schemeTitle: activeScheme.title,
      structure: activeScheme.structure || [],
      locale: uiLocale,
    });
    onApplySchemeHtml(built.title, built.html);
  };

  const handleGenerateSkeleton = () => {
    const draft = buildSchemeDraftHtml(selectedSchemeId, {
      title: config.compass.topicSetup?.delimitedTopic || '',
      tema: config.compass.problem || '',
      ...schemeValues,
    });
    onApplySchemeHtml(draft.title || activeScheme.title, draft.html);
  };

  const handleGenerateFromWorkshop = (e: React.FormEvent) => {
    e.preventDefault();
    handleGenerateSkeleton();
  };

  const usesFieldInstrument = shouldShowFieldInstrument(config.methodology);

  return (
    <StationShell
      stationId="estacao-3"
      orderBadge="3"
      title={pick('Método & Esqueleto', 'Method & Chapter Plan')}
      experienceLevel={experienceLevel}
      reviewReason={reviewReason}
      prevStationId="estacao-2"
      prevLabel={pick('Objetivos', 'Objectives')}
      nextStationId="estacao-4"
      nextLabel={pick('Ir para Escrita Guiada', 'Go to Guided Writing')}
      onNavigate={onNavigate}
      onDismissReview={onDismissReview}
    >
      {/* Specialist 1: Como vais obter as respostas? */}
      <section
        className="rounded-lg border p-3 space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
          {pick('1. Como vais obter as respostas?', '1. How will you gather answers?')}
        </h3>
        <div className="space-y-1.5">
          {methodOptions.map((m) => {
            const active = config.methodology === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onChangeConfig((prev) => ({
                    ...prev,
                    methodology: m.id as MethodologyId,
                  }));
                  onUpstreamChange('method');
                }}
                className="w-full text-left px-2.5 py-2 rounded border flex items-start justify-between gap-2 cursor-pointer transition-colors hover:bg-[var(--bg-surface)]"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                    {m.name}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] leading-snug">
                    {m.summary}
                  </div>
                </div>
                {active && (
                  <Check
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--accent-ink)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-1">
          <label
            htmlFor="journeyMethodSummary"
            className="block text-[13px] font-medium text-[var(--text-ink)] mb-1"
          >
            {pick('Resume o teu plano em 2 linhas:', 'Summarize your plan in 2 lines:')}
          </label>
          <textarea
            id="journeyMethodSummary"
            rows={2}
            value={config.compass.methodSummary}
            onChange={(e) => {
              const val = e.target.value;
              onChangeConfig((prev) => ({
                ...prev,
                compass: { ...prev.compass, methodSummary: val },
              }));
              onUpstreamChange('method');
            }}
            placeholder={pick(
              'Ex.: Estudo por questionário aplicado a 80 participantes e análise descritiva.',
              'E.g., Survey applied to 80 participants with descriptive analysis.'
            )}
            className="w-full p-2 rounded border text-[13.5px] leading-snug"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
        </div>
      </section>

      {/* Direct bridge to independent Questionnaire & Interview Sub-assistant — only shown when method uses field instruments */}
      {usesFieldInstrument && (
        <section
          className="rounded-lg border p-3 space-y-2"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent-ink)',
          }}
        >
          <div className="flex items-start gap-2">
            <ClipboardList className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h3 className="text-[14px] font-semibold text-[var(--text-ink)]">
                {pick('Questionário ou Guião de Entrevista', 'Questionnaire or Interview Guide')}
              </h3>
              <p className="text-[12.5px] text-[var(--text-muted)] leading-snug mt-0.5">
                {pick(
                  'Abre o sub-assistente independente para criar, auditar e inserir o teu instrumento como apêndice.',
                  'Open the standalone sub-assistant to build, audit, and append your instrument.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInstrumentStudio}
            className="px-2.5 py-1.5 rounded text-[13px] font-semibold text-white cursor-pointer hover:opacity-95"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {pick('Abrir Sub-assistente…', 'Open Sub-assistant…')}
          </button>
        </section>
      )}

      {/* Specialist 2: Esqueleto de organização */}
      <section
        className="rounded-lg border p-3 space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-[var(--accent-ink)]" aria-hidden="true" />
          <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
            {pick('2. Como queres organizar o texto?', '2. How do you want to organize the draft?')}
          </h3>
        </div>
        <select
          aria-label={pick('Escolher esquema de organização', 'Choose outline structure')}
          value={selectedSchemeId}
          onChange={(e) => handleSelectScheme(e.target.value as SchemeId)}
          className="w-full px-2.5 py-1.5 rounded border text-[13.5px]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        >
          {DISSERTATION_SCHEMES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <p className="text-[12.5px] text-[var(--text-muted)] leading-snug">
          {activeScheme.whenToUse || (uiLocale === 'en' ? 'Structured skeleton ready for editing.' : 'Esqueleto estruturado pronto para editar.')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="generate-outline-hints-btn"
            onClick={handleGenerateOutlineWithHints}
            className="px-2.5 py-1.5 rounded text-[13px] font-semibold text-white cursor-pointer hover:opacity-95"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            {pick('Gerar esqueleto com notas de 1 linha', 'Generate outline with 1-line hints')}
          </button>
          <button
            type="button"
            onClick={handleGenerateSkeleton}
            className="px-2.5 py-1.5 rounded border text-[13px] font-semibold cursor-pointer hover:bg-[var(--bg-surface)]"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-ink)',
            }}
          >
            {pick('Gerar rascunho-modelo', 'Generate sample draft')}
          </button>
        </div>
      </section>

      {/* Collapsible detailed rhetorical schemes workshop (14 models) */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          data-testid="drawer-schemes-workshop-toggle"
          aria-expanded={showSchemeWorkshop}
          onClick={() => setShowSchemeWorkshop((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span>{pick('Comparar e preencher os 14 esquemas', 'Compare & fill all 14 outlines')}</span>
          {showSchemeWorkshop ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showSchemeWorkshop && (
          <div className="p-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <SchemesWorkshopPanel
              useWideGrid={false}
              selectedSchemeId={selectedSchemeId}
              selectedScheme={activeScheme}
              schemeValues={schemeValues}
              brainstormCardCount={brainstormCards.length}
              hasCompassData={hasCompassData}
              onSelectScheme={handleSelectScheme}
              onChangeFieldValue={handleChangeFieldValue}
              onImportFromBoard={handleImportFromBoard}
              onImportFromCompass={handleImportFromCompass}
              onGenerateScheme={handleGenerateFromWorkshop}
            />
          </div>
        )}
      </div>

      {/* Collapsible theoretical scaffold */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowChapterHelper((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span>{pick('Andaime rápido para Capítulo Teórico', 'Quick Theoretical Chapter Scaffold')}</span>
          {showChapterHelper ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showChapterHelper && (
          <div className="p-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <ChapterScaffoldCard onInsertHtml={onInsertHtml} />
          </div>
        )}
      </div>

      {/* Collapsible data tools */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowDataTools((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span>{pick('Ferramentas de dados, amostra e tabelas', 'Data, sample size, and table helpers')}</span>
          {showDataTools ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showDataTools && (
          <div className="p-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <DataToolsBlock onInsertHtml={onInsertHtml} />
          </div>
        )}
      </div>
      {/* Collapsible data collection & ethics guide */}
      <DataEthicsGuideCard
        scopeKey={scopeKey}
        defaultOpen={false}
        onInsertHtml={onInsertHtml}
      />
    </StationShell>
  );
};
