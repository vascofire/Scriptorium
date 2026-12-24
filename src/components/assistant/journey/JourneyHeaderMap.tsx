import React from 'react';
import {
  AlertCircle,
  BookMarked,
  Check,
  GripHorizontal,
  Layers,
  Maximize2,
  Minimize2,
  Sparkles,
  X,
} from 'lucide-react';
import type { AssistantExperienceLevel } from '../../../types/editor';
import type { JourneyStateSnapshot, JourneyStationId } from '../../../utils/journeyEngine';
import { useUiLocale } from '../../../contexts/UiLocaleContext';

interface JourneyHeaderMapProps {
  snapshot: JourneyStateSnapshot;
  activeStationId: JourneyStationId;
  onSelectStation: (id: JourneyStationId) => void;
  experienceLevel: AssistantExperienceLevel;
  onChangeExperienceLevel: (level: AssistantExperienceLevel) => void;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  onCloseFloating?: () => void;
  onStartHeaderDrag?: (e: React.PointerEvent<HTMLDivElement>) => void;
  memoryOpen?: boolean;
  memoryAlertCount?: number;
  onToggleMemory?: () => void;
  supportsOpen?: boolean;
  onToggleSupports?: () => void;
  hidePriorityJump?: boolean;
}

export const JourneyHeaderMap: React.FC<JourneyHeaderMapProps> = ({
  snapshot,
  activeStationId,
  onSelectStation,
  experienceLevel,
  onChangeExperienceLevel,
  expanded = false,
  onToggleExpanded,
  onCloseFloating,
  onStartHeaderDrag,
  memoryOpen = false,
  memoryAlertCount = 0,
  onToggleMemory,
  supportsOpen = false,
  onToggleSupports,
  hidePriorityJump = false,
}) => {
  const { pick } = useUiLocale();

  const isParallelActive = activeStationId === 'leituras';
  const showPriorityJump =
    !hidePriorityJump &&
    snapshot.recommendedStationId !== activeStationId &&
    !isParallelActive;

  return (
    <header
      className="relative z-50 shrink-0 border-b"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Top calm awareness strip */}
      <div
        className={`px-3 pt-2 pb-1.5 space-y-1.5 ${
          expanded ? 'cursor-move select-none' : ''
        }`}
        onPointerDown={expanded ? onStartHeaderDrag : undefined}
      >
        {/* Row 1: Title, overall %, review badge, window controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {expanded && (
              <GripHorizontal
                className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="text-[14px] font-semibold text-[var(--text-ink)] truncate">
              {pick('Mapa da Jornada', 'Journey Map')}
            </span>
            <span
              className="text-[12.5px] font-code tabular-nums text-[var(--text-subtle)] shrink-0"
              title={pick('Progresso geral das etapas', 'Overall journey progress')}
            >
              {snapshot.overallPct}%
            </span>
            {snapshot.reviewNeededCount > 0 && (
              <span
                className="text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
                style={{ color: 'var(--warn-ink)' }}
              >
                <AlertCircle className="w-3 h-3" aria-hidden="true" />
                {snapshot.reviewNeededCount} {pick('rever', 'review')}
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1 shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {onToggleExpanded && (
              <button
                type="button"
                onClick={onToggleExpanded}
                title={
                  expanded
                    ? pick('Acoplar assistente à direita', 'Dock assistant to right side')
                    : pick('Abrir assistente em janela grande', 'Open assistant in large window')
                }
                aria-label={
                  expanded
                    ? pick('Acoplar assistente', 'Dock assistant')
                    : pick('Janela grande', 'Expand window')
                }
                className="p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                {expanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            {expanded && onCloseFloating && (
              <button
                type="button"
                onClick={onCloseFloating}
                aria-label={pick('Fechar janela do assistente', 'Close assistant window')}
                className="p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Guidance mode + unified Retrato + Apoios triggers */}
        <div
          className="flex items-center justify-between gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="inline-flex rounded border overflow-hidden shrink-0"
            style={{ borderColor: 'var(--border-hairline)' }}
            role="group"
            aria-label={pick('Profundidade das orientações', 'Guidance depth')}
          >
            <button
              type="button"
              aria-pressed={experienceLevel === 'iniciante'}
              onClick={() => onChangeExperienceLevel('iniciante')}
              className="px-2 py-0.5 text-[12px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  experienceLevel === 'iniciante' ? 'var(--accent-ink)' : 'transparent',
                color:
                  experienceLevel === 'iniciante' ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              {pick('Guiado', 'Guided')}
            </button>
            <button
              type="button"
              aria-pressed={experienceLevel === 'avancado'}
              onClick={() => onChangeExperienceLevel('avancado')}
              className="px-2 py-0.5 text-[12px] font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  experienceLevel === 'avancado' ? 'var(--accent-ink)' : 'transparent',
                color:
                  experienceLevel === 'avancado' ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              {pick('Direto', 'Direct')}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleMemory && (
              <button
                type="button"
                data-testid="project-memory-toggle"
                aria-expanded={memoryOpen}
                onClick={onToggleMemory}
                title={pick('Abrir retrato unificado e prioridades do trabalho', 'Open unified project snapshot')}
                className="px-2 py-0.5 rounded border text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors hover:bg-[var(--bg-surface)] whitespace-nowrap"
                style={{
                  borderColor: memoryOpen ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  backgroundColor: memoryOpen ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  color: memoryOpen ? 'var(--accent-ink)' : 'var(--text-ink)',
                }}
              >
                <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{pick('Retrato', 'Snapshot')}</span>
                {memoryAlertCount > 0 && (
                  <span className="font-code text-[11px] font-semibold" style={{ color: 'var(--warn-ink)' }}>
                    {memoryAlertCount}
                  </span>
                )}
              </button>
            )}

            {onToggleSupports && (
              <button
                type="button"
                data-testid="journey-supports-toggle"
                aria-expanded={supportsOpen}
                onClick={onToggleSupports}
                title={pick('Abrir gaveta de apoios extra', 'Open extra supports drawer')}
                className="px-2 py-0.5 rounded border text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors hover:bg-[var(--bg-surface)] whitespace-nowrap"
                style={{
                  borderColor: supportsOpen ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  backgroundColor: supportsOpen ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  color: supportsOpen ? 'var(--accent-ink)' : 'var(--text-ink)',
                }}
              >
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{pick('Apoios', 'Tools')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Non-linear Station Map (0..6) + Parallel Sources trail in crisp 4x2 grid */}
      <nav
        aria-label={pick('Estações da jornada académica', 'Academic journey stations')}
        className="px-2.5 pb-2 grid grid-cols-4 gap-1"
      >
        {snapshot.stations.map((st) => {
          const active = activeStationId === st.id;
          const isDone = st.status === 'done';
          const isReview = st.status === 'review';

          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelectStation(st.id)}
              aria-current={active ? 'step' : undefined}
              title={`${st.orderLabel}. ${st.title}${st.reviewReason ? ` — ${st.reviewReason}` : ''}`}
              className="min-w-0 px-1.5 py-1.5 rounded border text-center cursor-pointer transition-colors flex items-center justify-center gap-1"
              style={{
                backgroundColor: active
                  ? 'var(--accent-soft)'
                  : 'var(--bg-surface)',
                borderColor: active
                  ? 'var(--accent-ink)'
                  : isReview
                  ? 'var(--warn-ink)'
                  : 'var(--border-hairline)',
                color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
              }}
            >
              <span className="inline-flex items-center shrink-0 text-[11.5px] font-code font-semibold tabular-nums">
                {isDone ? (
                  <Check
                    className="w-3 h-3"
                    style={{ color: 'var(--ok-ink)' }}
                    aria-hidden="true"
                  />
                ) : isReview ? (
                  <AlertCircle
                    className="w-3 h-3"
                    style={{ color: 'var(--warn-ink)' }}
                    aria-hidden="true"
                  />
                ) : (
                  <span>{st.orderLabel}</span>
                )}
              </span>
              <span className="text-[11.5px] font-medium leading-tight whitespace-nowrap">
                {st.shortTitle}
              </span>
            </button>
          );
        })}

        {/* Parallel Trail button */}
        <button
          type="button"
          onClick={() => onSelectStation('leituras')}
          aria-pressed={isParallelActive}
          title={snapshot.parallelSources.subtitle}
          className="min-w-0 px-1.5 py-1.5 rounded border cursor-pointer transition-colors flex items-center justify-center gap-1"
          style={{
            backgroundColor: isParallelActive ? 'var(--accent-soft)' : 'var(--bg-canvas)',
            borderColor: isParallelActive ? 'var(--accent-ink)' : 'var(--border-strong)',
            color: isParallelActive ? 'var(--accent-ink)' : 'var(--text-ink)',
          }}
        >
          <BookMarked className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span className="text-[11.5px] font-semibold leading-tight whitespace-nowrap">
            {snapshot.parallelSources.shortTitle}
          </span>
        </button>
      </nav>

      {/* Single calm recommended step bar (only when user is browsing a different station) */}
      {showPriorityJump && (
        <div
          className="px-3 py-1.5 border-t flex items-center justify-between gap-2 text-[12.5px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="text-[var(--text-muted)] truncate">
            <strong className="text-[var(--text-ink)] font-medium">
              {pick('Sugestão:', 'Next:')}
            </strong>{' '}
            {snapshot.singlePriority.headline}
          </span>
          <button
            type="button"
            onClick={() => onSelectStation(snapshot.singlePriority.stationId)}
            className="text-[12.5px] font-semibold hover:underline cursor-pointer shrink-0"
            style={{ color: 'var(--accent-ink)' }}
          >
            {pick('Ir agora →', 'Go →')}
          </button>
        </div>
      )}
    </header>
  );
};
