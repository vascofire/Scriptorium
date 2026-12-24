import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import type { AssistantExperienceLevel, ProjectConfig } from '../../../types/editor';
import { getHypothesisGuidance } from '../../../utils/mentorEngine';
import { findWeakObjectiveVerb, type JourneyStationId } from '../../../utils/journeyEngine';
import { VERB_LADDER_LEVELS } from '../../../data/journeyCatalog';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import { StationShell } from './StationShell';

interface Station2DirectionProps {
  config: ProjectConfig;
  experienceLevel: AssistantExperienceLevel;
  reviewReason?: string;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onUpstreamChange: (field: 'objectives') => void;
  onNavigate: (id: JourneyStationId) => void;
  onDismissReview?: () => void;
}

export const Station2Direction: React.FC<Station2DirectionProps> = ({
  config,
  experienceLevel,
  reviewReason,
  onChangeConfig,
  onUpstreamChange,
  onNavigate,
  onDismissReview,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const en = uiLocale === 'en';
  const isGuided = experienceLevel === 'iniciante';
  const compass = config.compass;
  const hypGuidance = getHypothesisGuidance(config.methodology, uiLocale);
  const [newObj, setNewObj] = useState('');
  const [showVerbLadder, setShowVerbLadder] = useState(isGuided);

  const weakGeneralVerb = findWeakObjectiveVerb(compass.generalObjective);
  const hasWeakVerb = Boolean(weakGeneralVerb);
  const specificCount = compass.specificObjectives.filter((o) => o.text.trim().length > 0).length;
  const generalWords = compass.generalObjective.trim()
    ? compass.generalObjective.trim().split(/\s+/).length
    : 0;
  const generalLengthOk = generalWords >= 6 && generalWords <= 40;

  const addSpecific = () => {
    const trimmed = newObj.trim();
    if (!trimmed) return;
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        specificObjectives: [
          ...prev.compass.specificObjectives,
          { id: `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: trimmed },
        ],
      },
    }));
    setNewObj('');
    onUpstreamChange('objectives');
  };

  const removeSpecific = (idx: number) => {
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        specificObjectives: prev.compass.specificObjectives.filter((_, i) => i !== idx),
      },
    }));
    onUpstreamChange('objectives');
  };

  const updateSpecific = (idx: number, val: string) => {
    onChangeConfig((prev) => ({
      ...prev,
      compass: {
        ...prev.compass,
        specificObjectives: prev.compass.specificObjectives.map((item, i) =>
          i === idx ? { ...item, text: val } : item
        ),
      },
    }));
    onUpstreamChange('objectives');
  };

  return (
    <StationShell
      stationId="estacao-2"
      orderBadge="2"
      title={pick('Objetivos & Hipótese', 'Objectives & Hypothesis')}
      experienceLevel={experienceLevel}
      reviewReason={reviewReason}
      prevStationId="estacao-1"
      prevLabel={pick('Tema', 'Topic')}
      nextStationId="estacao-3"
      nextLabel={pick('Método & Esqueleto', 'Method & Outline')}
      onNavigate={onNavigate}
      onDismissReview={onDismissReview}
      onApplyTemplate={(tpl) => {
        onChangeConfig((prev) => ({
          ...prev,
          compass: { ...prev.compass, generalObjective: tpl },
        }));
        onUpstreamChange('objectives');
      }}
    >
      {/* Anchor reminder of Research Question */}
      {compass.researchQuestion.trim() && (
        <div
          className="p-2.5 rounded-md border text-[12.5px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="font-semibold text-[var(--text-subtle)] block">
            {pick('Pergunta que estes objetivos devem responder:', 'Question these objectives answer:')}
          </span>
          <p className="text-[var(--text-ink)] mt-0.5 leading-snug italic">
            “{compass.researchQuestion}”
          </p>
        </div>
      )}

      {/* Specialist 1: Objetivo Geral */}
      <section
        className="rounded-lg border p-3 space-y-2"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
            {pick('Objetivo Geral', 'Main Objective')}
          </h3>
          {compass.generalObjective.trim() && !hasWeakVerb && (
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--ok-ink)' }} />
          )}
        </div>

        <textarea
          rows={2}
          value={compass.generalObjective}
          onChange={(e) => {
            const val = e.target.value;
            onChangeConfig((prev) => ({
              ...prev,
              compass: { ...prev.compass, generalObjective: val },
            }));
            onUpstreamChange('objectives');
          }}
          placeholder={pick(
            'Ex.: Avaliar o impacto de X sobre Y no contexto Z.',
            'E.g., Evaluate the impact of X on Y in setting Z.'
          )}
          className="w-full p-2 rounded border text-[13.5px] leading-snug"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        />

        {hasWeakVerb && (
          <p
            className="text-[12.5px] flex items-start gap-1.5"
            style={{ color: 'var(--warn-ink)' }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              {pick(
                `Tenta trocar o verbo vago (“${weakGeneralVerb}”) por um verbo observável da escada abaixo.`,
                `Swap the vague verb (“${weakGeneralVerb}”) for a measurable verb from the ladder below.`
              )}
            </span>
          </p>
        )}

        {/* Silent objective criteria */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
          <span
            className="inline-flex items-center gap-1"
            style={{ color: compass.generalObjective.trim() && !hasWeakVerb ? 'var(--ok-ink)' : 'var(--text-subtle)' }}
          >
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            {pick('Verbo de ação claro', 'Clear action verb')}
          </span>
          <span
            className="inline-flex items-center gap-1"
            style={{ color: generalLengthOk ? 'var(--ok-ink)' : 'var(--text-subtle)' }}
          >
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            {pick('Tamanho realista (6–40 pal.)', 'Realistic length (6–40 w)')}
          </span>
          <span
            className="inline-flex items-center gap-1"
            style={{ color: specificCount >= 2 && specificCount <= 4 ? 'var(--ok-ink)' : 'var(--text-subtle)' }}
          >
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            {pick('2 a 4 específicos', '2–4 specific steps')}
          </span>
        </div>

        {/* Commented Verb Ladder */}
        <div
          className="rounded border overflow-hidden"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
        >
          <button
            type="button"
            onClick={() => setShowVerbLadder((v) => !v)}
            aria-expanded={showVerbLadder}
            className="w-full px-2.5 py-1.5 flex items-center justify-between text-[12.5px] font-medium text-[var(--text-ink)] cursor-pointer hover:bg-[var(--bg-elevated)]"
          >
            <span>{pick('Escada de verbos (clica para usar no Objetivo Geral)', 'Verb ladder (click to apply to main goal)')}</span>
            {showVerbLadder ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showVerbLadder && (
            <div className="p-2.5 border-t space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
              {VERB_LADDER_LEVELS.map((lvl) => (
                <div key={lvl.id} className="space-y-1">
                  <div className="text-[12px] font-semibold text-[var(--text-ink)]">
                    {en ? lvl.levelLabelEn : lvl.levelLabelPt}
                  </div>
                  <p className="text-[11.5px] text-[var(--text-muted)] leading-snug">
                    {en ? lvl.hintEn : lvl.hintPt}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {(en ? lvl.verbsEn : lvl.verbsPt).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          const rest = compass.generalObjective.trim();
                          const next = rest ? `${v} ${rest.charAt(0).toLowerCase()}${rest.slice(1)}` : `${v} `;
                          onChangeConfig((prev) => ({
                            ...prev,
                            compass: { ...prev.compass, generalObjective: next },
                          }));
                          onUpstreamChange('objectives');
                        }}
                        className="px-2 py-0.5 rounded border text-[12px] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)] cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-ink)',
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Specialist 2: Objetivos Específicos */}
      <section
        className="rounded-lg border p-3 space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
            {pick('Objetivos Específicos (2 a 4 passos)', 'Specific Objectives (2–4 steps)')}
          </h3>
          <span className="text-[12px] font-code tabular-nums text-[var(--text-subtle)]">
            {compass.specificObjectives.length}
          </span>
        </div>

        <div className="space-y-1.5">
          {compass.specificObjectives.map((obj, idx) => {
            const weakSpec = findWeakObjectiveVerb(obj.text);
            return (
              <div key={obj.id || idx} className="space-y-0.5">
                <div className="flex items-start gap-1.5">
                  <span className="text-[12.5px] font-code font-semibold text-[var(--text-subtle)] pt-2 w-5 shrink-0">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={obj.text}
                    onChange={(e) => updateSpecific(idx, e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded border text-[13.5px]"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: weakSpec ? 'var(--warn-ink)' : 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                  <button
                    type="button"
                    aria-label={pick('Remover objetivo específico', 'Remove specific objective')}
                    onClick={() => removeSpecific(idx)}
                    className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {weakSpec && (
                  <p
                    className="pl-6 text-[11.5px] flex items-center gap-1"
                    style={{ color: 'var(--warn-ink)' }}
                  >
                    <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      {pick(
                        `Verbo vago (“${weakSpec}”): experimenta Identificar, Comparar ou Caracterizar.`,
                        `Vague verb (“${weakSpec}”): try Identify, Compare, or Characterize.`
                      )}
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newObj}
            onChange={(e) => setNewObj(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSpecific();
              }
            }}
            placeholder={pick('Ex.: Identificar os fatores mais frequentes…', 'E.g., Identify the most common factors…')}
            className="flex-1 min-w-0 px-2 py-1.5 rounded border text-[13.5px]"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
          <button
            type="button"
            onClick={addSpecific}
            className="px-2.5 py-1.5 rounded text-[13px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0 hover:opacity-95"
            style={{ backgroundColor: 'var(--accent-ink)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{pick('Adicionar', 'Add')}</span>
          </button>
        </div>

        {compass.specificObjectives.length > 5 && (
          <p className="text-[12px]" style={{ color: 'var(--warn-ink)' }}>
            {pick(
              'Mais de 5 objetivos costuma dificultar a conclusão — considera agrupar os mais parecidos.',
              'More than 5 objectives can be hard to finish — consider merging closely related ones.'
            )}
          </p>
        )}

        {isGuided && (
          <div
            className="p-2.5 rounded border text-[12px] space-y-1 text-[var(--text-muted)]"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="font-semibold text-[var(--text-ink)]">
              {pick('Exemplo completo de ligação:', 'Full alignment example:')}
            </div>
            <div>
              <strong>{pick('Pergunta: ', 'Question: ')}</strong>
              {pick('Como o horário escolar influencia o sono de jovens?', 'How do school start times affect teen sleep?')}
            </div>
            <div>
              <strong>{pick('Geral: ', 'Main: ')}</strong>
              {pick('Avaliar a relação entre horário de entrada e horas de sono em alunos do secundário.', 'Evaluate the link between start times and sleep duration among high-schoolers.')}
            </div>
            <div>
              <strong>{pick('Específicos: ', 'Specific: ')}</strong>
              {pick('(1) Mapear horários; (2) Identificar duração média do sono; (3) Comparar desempenho matinal.', '(1) Map schedules; (2) Identify average sleep duration; (3) Compare morning performance.')}
            </div>
          </div>
        )}
      </section>

      {/* Specialist 3: Hipótese (smartly adapted by methodology) */}
      <section
        className="rounded-lg border p-3 space-y-2"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
            {hypGuidance.fieldLabel}
          </h3>
          <span
            className="text-[11.5px] font-medium"
            style={{
              color:
                hypGuidance.necessity === 'recommended' ? 'var(--accent-ink)' : 'var(--text-subtle)',
            }}
          >
            {hypGuidance.badgeText}
          </span>
        </div>
        <p className="text-[12.5px] text-[var(--text-muted)] leading-snug">
          {hypGuidance.whenAndWhy}
        </p>
        <textarea
          rows={2}
          value={compass.hypothesis}
          onChange={(e) => {
            const val = e.target.value;
            onChangeConfig((prev) => ({
              ...prev,
              compass: { ...prev.compass, hypothesis: val },
            }));
            onUpstreamChange('objectives');
          }}
          placeholder={hypGuidance.placeholder}
          className="w-full p-2 rounded border text-[13.5px] leading-snug"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        />
        {!compass.hypothesis.trim() && (
          <button
            type="button"
            onClick={() =>
              onChangeConfig((prev) => ({
                ...prev,
                compass: { ...prev.compass, hypothesis: hypGuidance.starterFormula },
              }))
            }
            className="text-[12.5px] font-medium hover:underline cursor-pointer"
            style={{ color: 'var(--accent-ink)' }}
          >
            {pick('Usar fórmula de arranque', 'Use starter formula')}
          </button>
        )}
      </section>
    </StationShell>
  );
};
