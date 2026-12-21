import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  HelpCircle,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { CARS_MOVES, PHASE_WRITING_FLOWS } from '../../data/academicCatalog';
import type { AcademicPhaseId, AssistantExperienceLevel, ProjectConfig } from '../../types/editor';
import { detectActiveAcademicPhase, evaluatePhaseReadiness } from '../../utils/academicEngine';
import { SourceTag } from '../SourceTag';
import {
  loadScopedPhaseMoves,
  saveScopedPhaseMoves,
} from '../../utils/assistantStorage';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { PhaseWeakStrongCard } from './PhaseWeakStrongCard';
import { GlossaryPopover } from './GlossaryPopover';
import { DataEthicsGuideCard } from './MiniGuidesHub';
import { ChapterScaffoldCard } from './ChapterScaffoldCard';

interface PhaseFlowPanelProps {
  scopeKey?: string;
  config: ProjectConfig;
  headings: string[];
  paragraphs: string[];
  precedingHeading: string;
  expanded?: boolean;
  experienceLevel?: AssistantExperienceLevel;
  onInsertHtml: (html: string) => void;
  onJumpToCompass?: () => void;
}

export const PhaseFlowPanel: React.FC<PhaseFlowPanelProps> = ({
  scopeKey = 'standalone',
  config,
  headings,
  paragraphs,
  precedingHeading,
  expanded = false,
  experienceLevel = 'avancado',
  onInsertHtml,
  onJumpToCompass,
}) => {
  const { pick } = useUiLocale();
  const detectedPhase = useMemo(
    () => detectActiveAcademicPhase(precedingHeading, headings),
    [precedingHeading, headings]
  );

  const [autoSyncCursor, setAutoSyncCursor] = useState(true);
  const [selectedPhaseId, setSelectedPhaseId] = useState<AcademicPhaseId>(detectedPhase);
  const [checkedMovesByPhase, setCheckedMovesByPhase] = useState<Record<string, boolean>>(() =>
    loadScopedPhaseMoves(scopeKey)
  );
  const prevScopeRef = React.useRef(scopeKey);
  const hydratedScopeRef = React.useRef(scopeKey);

  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      setCheckedMovesByPhase(loadScopedPhaseMoves(scopeKey));
    }
  }, [scopeKey]);

  useEffect(() => {
    if (hydratedScopeRef.current !== scopeKey) {
      hydratedScopeRef.current = scopeKey;
      return;
    }
    saveScopedPhaseMoves(scopeKey, checkedMovesByPhase);
  }, [scopeKey, checkedMovesByPhase]);

  useEffect(() => {
    if (autoSyncCursor) {
      setSelectedPhaseId(detectedPhase);
    }
  }, [autoSyncCursor, detectedPhase]);

  const activeIndex = Math.max(
    0,
    PHASE_WRITING_FLOWS.findIndex((p) => p.id === selectedPhaseId)
  );
  const phase = PHASE_WRITING_FLOWS[activeIndex] || PHASE_WRITING_FLOWS[0];

  const readiness = useMemo(
    () => evaluatePhaseReadiness(phase.id, headings, paragraphs, config.compass),
    [phase.id, headings, paragraphs, config.compass]
  );

  const handleSelectPhase = (id: AcademicPhaseId) => {
    setAutoSyncCursor(false);
    setSelectedPhaseId(id);
  };

  const toggleMove = (idx: number) => {
    const key = `${phase.id}:${idx}`;
    setCheckedMovesByPhase((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const completedMovesCount = phase.essentialMoves.filter(
    (_, idx) => checkedMovesByPhase[`${phase.id}:${idx}`]
  ).length;

  return (
    <div className="space-y-3 text-xs">
      {/* Phase Auto-Detection Bar */}
      <div
        className="p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="min-w-0">
          <div className="text-[10.5px] text-[var(--text-subtle)]">
            {pick('Fase detetada no cursor', 'Phase detected at cursor')}
          </div>
          <div className="font-semibold text-[var(--text-ink)] truncate">
            {PHASE_WRITING_FLOWS.find((p) => p.id === detectedPhase)?.shortTitle || pick('Introdução', 'Introduction')}
            {precedingHeading ? ` · “${precedingHeading}”` : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setAutoSyncCursor((prev) => {
              const next = !prev;
              if (next) setSelectedPhaseId(detectedPhase);
              return next;
            });
          }}
          aria-pressed={autoSyncCursor}
          className="px-2 py-1 rounded border text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
          style={{
            borderColor: autoSyncCursor ? 'var(--accent-ink)' : 'var(--border-hairline)',
            backgroundColor: autoSyncCursor ? 'var(--accent-soft)' : 'var(--bg-surface)',
            color: autoSyncCursor ? 'var(--accent-ink)' : 'var(--text-muted)',
          }}
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          <span>{autoSyncCursor ? pick('Sincronizado', 'Synced') : pick('Sincronizar cursor', 'Sync cursor')}</span>
        </button>
      </div>

      {/* 6-Phase Selector */}
      <div
        className={expanded ? 'grid grid-cols-6 gap-1.5' : 'grid grid-cols-2 gap-1.5'}
        role="tablist"
        aria-label={pick('Fases do trabalho académico', 'Academic work phases')}
      >
        {PHASE_WRITING_FLOWS.map((p) => {
          const isSelected = p.id === phase.id;
          const isCursorHere = p.id === detectedPhase;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectPhase(p.id)}
              className="px-2 py-1.5 rounded-md border text-[10.5px] font-semibold text-left transition-colors cursor-pointer relative"
              style={{
                backgroundColor: isSelected ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                borderColor: isSelected
                  ? 'var(--accent-ink)'
                  : isCursorHere
                  ? 'var(--border-strong)'
                  : 'var(--border-hairline)',
                color: isSelected ? '#FFFFFF' : 'var(--text-ink)',
              }}
            >
              <span className="block truncate">
                {p.order}. {p.shortTitle}
              </span>
            </button>
          );
        })}
      </div>

      {/* Phase Header & Goal */}
      <section
        className="p-3 rounded-lg border space-y-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold text-xs text-[var(--accent-ink)] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{phase.title}</span>
            </h3>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-1 leading-relaxed">
              {phase.goalSummary}
            </p>
          </div>
        </div>

        {/* Compass Anchor & Readiness */}
        <div
          className="p-2 rounded border space-y-1 text-[11px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: readiness.hasSectionInDoc ? 'var(--border-hairline)' : 'var(--warn-ink)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-ink)] inline-flex items-center gap-1">
              <Compass className="w-3 h-3 text-[var(--accent-ink)]" aria-hidden="true" />
              <span>{pick('Âncora da Bússola', 'Compass Anchor')}</span>
            </span>
            {onJumpToCompass && (
              <button
                type="button"
                onClick={onJumpToCompass}
                className="text-[10.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
              >
                {pick('Editar Bússola →', 'Edit Compass →')}
              </button>
            )}
          </div>
          <p className="text-[var(--text-ink)] leading-snug">{readiness.compassAnchorText}</p>
          <ul className="space-y-0.5 text-[10.5px] text-[var(--text-muted)]">
            {readiness.readinessNotes.map((note, idx) => (
              <li key={idx}>• {note}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Essential Moves Checklist */}
      <section
        className="p-3 rounded-lg border space-y-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold text-[11px] text-[var(--text-ink)]">
            {pick('Movimentos essenciais da fase', 'Essential moves for this phase')}
          </h4>
          <span className="font-code text-[10px] text-[var(--text-subtle)]">
            {completedMovesCount}/{phase.essentialMoves.length}
          </span>
        </div>
        <div className="space-y-1.5">
          {phase.essentialMoves.map((move, idx) => {
            const checked = Boolean(checkedMovesByPhase[`${phase.id}:${idx}`]);
            return (
              <label
                key={idx}
                className="flex items-start gap-2 p-2 rounded border cursor-pointer hover:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: checked ? 'var(--ok-ink)' : 'var(--border-hairline)',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleMove(idx)}
                  className="mt-0.5 accent-[var(--accent-ink)] cursor-pointer shrink-0"
                />
                <span
                  className={`text-[11px] leading-snug ${
                    checked ? 'line-through text-[var(--text-subtle)]' : 'text-[var(--text-ink)]'
                  }`}
                >
                  {move}
                </span>
              </label>
            );
          })}
        </div>

        {/* Dedicated CARS breakdown when viewing Introdução */}
        {phase.id === 'introducao' && (
          <details
            className="mt-2 rounded border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <summary className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-ink)] cursor-pointer">
              {pick('Detalhe do Modelo CARS (Swales · 3 Movimentos)', 'CARS Model Detail (Swales · 3 Moves)')}
            </summary>
            <div
              className="px-2.5 pb-2.5 pt-2 space-y-2 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
                <span>{pick('O que significa CARS?', 'What is CARS?')}</span>
                <GlossaryPopover termId="cars" />
              </div>
              {CARS_MOVES.map((m) => (
                <div key={m.id} className="space-y-0.5">
                  <div className="font-semibold text-[11px] text-[var(--text-ink)]">{m.title}</div>
                  <p className="text-[10.5px] text-[var(--text-muted)]">{m.subtitle}</p>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      {/* Onda 2: Weak vs. Strong Comparator for the active phase */}
      <PhaseWeakStrongCard
        phaseId={phase.id}
        areaId={config.compass.topicSetup?.areaId}
        defaultOpen={experienceLevel === 'iniciante'}
        onInsertHtml={onInsertHtml}
      />

      {/* Onda 2: Contextual Data Collection & Ethics Guide on Methodology */}
      {phase.id === 'metodologia' && (
        <DataEthicsGuideCard
          scopeKey={scopeKey}
          defaultOpen={experienceLevel === 'iniciante'}
          onInsertHtml={onInsertHtml}
        />
      )}

      {/* Recommended Verbs & Clickable Starters */}
      <section
        className="p-3 rounded-lg border space-y-2.5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div>
          <h4 className="font-semibold text-[11px] text-[var(--text-subtle)] mb-1">
            {pick('Verbos recomendados nesta fase (clique para inserir)', 'Recommended verbs for this phase (click to insert)')}
          </h4>
          <div className="flex flex-wrap gap-1">
            {phase.recommendedVerbs.map((verb) => (
              <button
                key={verb}
                type="button"
                onClick={() => onInsertHtml(`${verb} `)}
                className="px-2 py-0.5 rounded border text-[11px] font-medium hover:border-[var(--accent-ink)] hover:text-[var(--accent-ink)] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                {verb}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <h4 className="font-semibold text-[11px] text-[var(--text-subtle)]">
            {pick('Arranques guiados (inserir no cursor)', 'Guided sentence starters (insert at cursor)')}
          </h4>
          {phase.starters.map((st, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onInsertHtml(`<p>${st.text}</p>`)}
              className="w-full text-left p-2 rounded border hover:border-[var(--accent-ink)] transition-colors cursor-pointer space-y-0.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[11px] text-[var(--accent-ink)]">
                  {st.label}
                </span>
                <Plus className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[11px] text-[var(--text-ink)] leading-snug">“{st.text}”</p>
            </button>
          ))}
        </div>
      </section>

      {/* Pitfalls & Diagnostic Check */}
      <section
        className="p-3 rounded-lg border space-y-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-1">
          <h4 className="font-semibold text-[11px] text-[var(--warn-ink)] flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{pick('Erros comuns a evitar', 'Common pitfalls to avoid')}</span>
          </h4>
          <ul className="space-y-1 text-[11px] text-[var(--text-muted)]">
            {phase.avoidPitfalls.map((pitfall, idx) => (
              <li key={idx}>• {pitfall}</li>
            ))}
          </ul>
        </div>

        <div
          className="p-2 rounded border text-[11px] flex items-start gap-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <HelpCircle className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-semibold text-[var(--text-ink)] block">{pick('Teste de fecho:', 'Closing check:')}</span>
            <span className="text-[var(--text-muted)]">{phase.diagnosticQuestion}</span>
          </div>
        </div>

        <div className="text-[10px] text-[var(--text-subtle)] flex items-center justify-between gap-2 pt-0.5">
          <span>
            <SourceTag src={phase.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
          </span>
          {completedMovesCount === phase.essentialMoves.length && (
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--ok-ink)]">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              <span>{pick('Fase revista', 'Phase reviewed')}</span>
            </span>
          )}
        </div>
      </section>

      {phase.id === 'referencial' && (
        <ChapterScaffoldCard onInsertHtml={onInsertHtml} />
      )}

      {/* Previous / Next Phase Navigation */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          disabled={activeIndex === 0}
          onClick={() => handleSelectPhase(PHASE_WRITING_FLOWS[activeIndex - 1].id)}
          className="px-2.5 py-1.5 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        >
          <ArrowLeft className="w-3 h-3" aria-hidden="true" />
          <span>{pick('Fase anterior', 'Previous phase')}</span>
        </button>
        <button
          type="button"
          disabled={activeIndex >= PHASE_WRITING_FLOWS.length - 1}
          onClick={() => handleSelectPhase(PHASE_WRITING_FLOWS[activeIndex + 1].id)}
          className="px-2.5 py-1.5 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-ink)',
          }}
        >
          <span>{pick('Próxima fase', 'Next phase')}</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
