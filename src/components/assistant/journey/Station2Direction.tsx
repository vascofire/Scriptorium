import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import type { AssistantExperienceLevel, ProjectConfig } from '../../../types/editor';
import { getHypothesisGuidance } from '../../../utils/mentorEngine';
import type { JourneyStationId } from '../../../utils/journeyEngine';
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

const WEAK_VERBS = ['entender', 'saber', 'conhecer', 'ver', 'falar', 'estudar sobre', 'abordar sobre'];
const SUGGESTED_VERBS_PT = [
  'Analisar',
  'Avaliar',
  'Comparar',
  'Identificar',
  'Caracterizar',
  'Descrever',
  'Investigar',
  'Propor',
];
const SUGGESTED_VERBS_EN = [
  'Analyze',
  'Evaluate',
  'Compare',
  'Identify',
  'Characterize',
  'Describe',
  'Investigate',
  'Propose',
];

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
  const compass = config.compass;
  const hypGuidance = getHypothesisGuidance(config.methodology, uiLocale);
  const [newObj, setNewObj] = useState('');

  const lowerGen = compass.generalObjective.toLowerCase();
  const hasWeakVerb = WEAK_VERBS.some((v) => lowerGen.startsWith(v));
  const verbsList = en ? SUGGESTED_VERBS_EN : SUGGESTED_VERBS_PT;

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
                'Tenta trocar verbos vagos (“entender”, “saber”) por um verbo observável da lista abaixo.',
                'Swap vague verbs (“understand”, “know”) for a measurable verb below.'
              )}
            </span>
          </p>
        )}

        <div className="flex flex-wrap gap-1 pt-0.5">
          {verbsList.map((v) => (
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
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              {v}
            </button>
          ))}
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
          {compass.specificObjectives.map((obj, idx) => (
            <div key={obj.id || idx} className="flex items-start gap-1.5">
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
                  borderColor: 'var(--border-hairline)',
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
          ))}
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
