import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, Lightbulb } from 'lucide-react';
import type {
  AssistantExperienceLevel,
  BrainstormCard,
  BrainstormCategory,
  ProjectConfig,
  TwentyQTargetId,
  WritingAnalysisReport,
  WritingStyleId,
} from '../../../types/editor';
import { TopicSetupCard } from '../TopicSetupCard';
import { JustificationAndVarsBlock } from '../JustificationAndVarsBlock';
import { PicoPccBuilderCard } from '../PicoPccBuilderCard';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import type { JourneyStationId } from '../../../utils/journeyEngine';
import { DiscoveryToolsDrawers } from './DiscoveryToolsDrawers';
import { StationShell } from './StationShell';

interface Station1DiscoveryProps {
  scopeKey: string;
  config: ProjectConfig;
  experienceLevel: AssistantExperienceLevel;
  currentTitle: string;
  activeStyleId: WritingStyleId;
  report: WritingAnalysisReport;
  reviewReason?: string;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onUpdateDocumentTitle?: (title: string) => void;
  onInsertHtml: (html: string) => void;
  onApplySchemeHtml: (title: string, html: string) => void;
  onApplyTwentyQTarget: (targetId: TwentyQTargetId, mode: 'style' | 'draft') => void;
  onUpstreamChange: (field: 'topic' | 'question') => void;
  onNavigate: (id: JourneyStationId) => void;
  onDismissReview?: () => void;
  onBrainstormChange?: (cards: BrainstormCard[]) => void;
  onTwentyQChange?: (answeredCount: number) => void;
  onSchemePreselected?: (schemeId: string) => void;
  brainstormJumpRequest?: { category: BrainstormCategory; starter: string; signal: number } | null;
}

export const Station1Discovery: React.FC<Station1DiscoveryProps> = ({
  scopeKey,
  config,
  experienceLevel,
  currentTitle,
  activeStyleId,
  report,
  reviewReason,
  onChangeConfig,
  onUpdateDocumentTitle,
  onInsertHtml,
  onApplySchemeHtml,
  onApplyTwentyQTarget,
  onUpstreamChange,
  onNavigate,
  onDismissReview,
  onBrainstormChange,
  onTwentyQChange,
  onSchemePreselected,
  brainstormJumpRequest,
}) => {
  const { pick } = useUiLocale();
  const [showPicoHelper, setShowPicoHelper] = useState(false);
  const [showJustification, setShowJustification] = useState(false);
  const [showTopicHelp, setShowTopicHelp] = useState(false);
  const [ideaHint, setIdeaHint] = useState('');

  const compass = config.compass;
  const showPicoOption =
    config.methodology === 'revisao-sistematica' ||
    config.methodology === 'revisao-escopo' ||
    config.methodology === 'revisao-narrativa' ||
    config.methodology === 'experimental' ||
    config.methodology === 'observacional';

  const handleApplyTopicTemplate = (tpl: string) => {
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        researchQuestion: tpl,
      },
    }));
    onUpstreamChange('question');
  };

  return (
    <StationShell
      stationId="estacao-1"
      orderBadge="1"
      title={pick('Tema, Título & Problema', 'Topic, Title & Problem')}
      experienceLevel={experienceLevel}
      reviewReason={reviewReason}
      prevStationId="estacao-0"
      prevLabel={pick('Início', 'Start')}
      nextStationId="estacao-2"
      nextLabel={pick('Objetivos & Hipótese', 'Objectives & Hypothesis')}
      onNavigate={onNavigate}
      onDismissReview={onDismissReview}
      onApplyTemplate={handleApplyTopicTemplate}
    >
      {/* Specialist 1: Tema & Viabilidade + Título */}
      <TopicSetupCard
        config={config}
        isAcademic={true}
        experienceLevel={experienceLevel}
        currentTitle={currentTitle}
        onChangeConfig={(updater) => {
          onChangeConfig(updater);
          onUpstreamChange('topic');
        }}
        onUpdateDocumentTitle={onUpdateDocumentTitle}
      />

      {/* Quick topic-discovery helper (only expanded when user wants help) */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowTopicHelp((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            {pick('Ainda não tens certeza do tema? Testar ângulos', 'Unsure about your topic? Test angles')}
          </span>
          {showTopicHelp ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showTopicHelp && (
          <div
            className="p-3 border-t space-y-2 text-[13px]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="text-[var(--text-muted)] leading-snug">
              {pick(
                'Escreve uma palavra do que te interessa (ex.: trânsito, escola, saúde, empresa) e escolhe um recorte prático:',
                'Write one interest word (e.g., transit, school, health, business) and choose a practical focus:'
              )}
            </p>
            <input
              type="text"
              value={ideaHint}
              onChange={(e) => setIdeaHint(e.target.value)}
              placeholder={pick('Ex.: acesso à saúde primária', 'E.g., primary healthcare access')}
              className="w-full px-2.5 py-1.5 rounded border text-[13.5px]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
            {ideaHint.trim() && (
              <div className="space-y-1.5 pt-1">
                {[
                  pick(
                    `Que dificuldades enfrentam os utilizadores em relação a “${ideaHint.trim()}”?`,
                    `What challenges do people face regarding “${ideaHint.trim()}”?`
                  ),
                  pick(
                    `Como evoluiu “${ideaHint.trim()}” nos últimos anos num local específico?`,
                    `How has “${ideaHint.trim()}” changed recently in a specific setting?`
                  ),
                  pick(
                    `Que fatores explicam melhores resultados em “${ideaHint.trim()}”?`,
                    `What factors explain better outcomes in “${ideaHint.trim()}”?`
                  ),
                ].map((q, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      onChangeConfig((prev) => ({
                        ...prev,
                        compass: { ...prev.compass, researchQuestion: q },
                      }));
                      onUpstreamChange('question');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded border text-[13px] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible deep discovery specialists: Brainstorm board & 20Q structure engine */}
      <DiscoveryToolsDrawers
        scopeKey={scopeKey}
        config={config}
        experienceLevel={experienceLevel}
        currentTitle={currentTitle}
        activeStyleId={activeStyleId}
        report={report}
        onApplySchemeHtml={onApplySchemeHtml}
        onApplyTwentyQTarget={onApplyTwentyQTarget}
        onNavigate={onNavigate}
        onBrainstormChange={onBrainstormChange}
        onTwentyQChange={onTwentyQChange}
        onSchemePreselected={onSchemePreselected}
        brainstormJumpRequest={brainstormJumpRequest}
      />

      {/* Specialist 2: Problema & Pergunta de Partida */}
      <section
        className="rounded-lg border p-3 space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
          {pick('Problema & Pergunta de Partida', 'Problem & Research Question')}
        </h3>

        <div>
          <label
            htmlFor="journeyProblemInput"
            className="block text-[13px] font-medium text-[var(--text-ink)] mb-1"
          >
            {pick('Que problema real queres esclarecer?', 'What real problem do you want to address?')}
          </label>
          <textarea
            id="journeyProblemInput"
            rows={2}
            value={compass.problem}
            onChange={(e) => {
              const val = e.target.value;
              onChangeConfig((prev) => ({
                ...prev,
                compass: { ...prev.compass, problem: val },
              }));
            }}
            placeholder={pick(
              'Ex.: Apesar dos novos equipamentos, os tempos de espera continuam elevados no bairro X.',
              'E.g., Despite new facilities, wait times remain high in district X.'
            )}
            className="w-full p-2 rounded border text-[13.5px] leading-snug"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
        </div>

        <div>
          <label
            htmlFor="journeyQuestionInput"
            className="block text-[13px] font-medium text-[var(--text-ink)] mb-1"
          >
            {pick('Pergunta central (termina com “?”)', 'Central research question (ends with “?”)')}
          </label>
          <textarea
            id="journeyQuestionInput"
            rows={2}
            value={compass.researchQuestion}
            onChange={(e) => {
              const val = e.target.value;
              onChangeConfig((prev) => ({
                ...prev,
                compass: { ...prev.compass, researchQuestion: val },
              }));
              onUpstreamChange('question');
            }}
            placeholder={pick(
              'Ex.: Em que medida X influencia Y no contexto Z durante o período W?',
              'E.g., To what extent does X influence Y in setting Z during period W?'
            )}
            className="w-full p-2 rounded border text-[13.5px] leading-snug"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor:
                compass.researchQuestion.trim().endsWith('?')
                  ? 'var(--ok-ink)'
                  : 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
          {compass.researchQuestion.trim() && !compass.researchQuestion.trim().endsWith('?') && (
            <p className="text-[12px] mt-1" style={{ color: 'var(--warn-ink)' }}>
              {pick(
                'Dica: formula a pergunta de partida em forma interrogativa (terminando com “?”).',
                'Tip: phrase your research question explicitly ending with “?”.'
              )}
            </p>
          )}
        </div>
      </section>

      {/* Specialist 3: Justificativa (collapsible so Station 1 stays focused) */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setShowJustification((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            {pick('Especialista de Justificativa (Por que este estudo importa)', 'Justification Specialist (Why this study matters)')}
          </span>
          {showJustification ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showJustification && (
          <div className="p-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <JustificationAndVarsBlock
              hypothesisText={compass.hypothesis}
              methodologyId={config.methodology}
              onInsertHtml={onInsertHtml}
            />
          </div>
        )}
      </div>

      {/* Specialist 4: PICO / PCC (ONLY surfaced when methodology warrants it!) */}
      {showPicoOption && (
        <div
          className="rounded-lg border overflow-hidden"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={() => setShowPicoHelper((v) => !v)}
            className="w-full px-3 py-2 flex items-center justify-between text-left text-[13.5px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <span>
              {experienceLevel === 'iniciante'
                ? pick('Ajuda para estruturar pergunta de saúde ou revisão', 'Structured framing helper for health or review')
                : pick('Ajuda estruturada para pergunta de saúde / revisão (PICO/PCC)', 'Structured framing helper for health/review (PICO/PCC)')}
            </span>
            {showPicoHelper ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showPicoHelper && (
            <div className="p-2.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <PicoPccBuilderCard
                config={config}
                expanded={true}
                onChangeConfig={(updater) => {
                  onChangeConfig(updater);
                  onUpstreamChange('question');
                }}
                onInsertHtml={onInsertHtml}
              />
            </div>
          )}
        </div>
      )}
    </StationShell>
  );
};
