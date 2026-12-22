import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Plus,
  Presentation,
  RotateCcw,
} from 'lucide-react';
import {
  DEFENSE_CHECKLIST_ITEMS,
  DEFENSE_DURATION_OPTIONS,
  DEFENSE_POSTURE_TIPS,
} from '../../data/onda3GuideData';
import type { ProjectConfig } from '../../types/editor';
import {
  loadScopedDefenseConfig,
  loadScopedMiniGuideChecks,
  saveScopedDefenseConfig,
  saveScopedMiniGuideChecks,
} from '../../utils/assistantStorage';
import {
  buildDefenseSlidePlan,
  formatDefenseScriptHtml,
  formatTimerClock,
} from '../../utils/onda3Defense';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { AiSuggestCard } from './AiSuggestCard';

interface DefenseSlidesCardProps {
  scopeKey?: string;
  config: ProjectConfig;
  currentTitle: string;
  docHtml: string;
  defaultOpen?: boolean;
  onInsertHtml?: (html: string) => void;
}

export const DefenseSlidesCard: React.FC<DefenseSlidesCardProps> = ({
  scopeKey = 'standalone',
  config,
  currentTitle,
  docHtml,
  defaultOpen = false,
  onInsertHtml,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(defaultOpen);
  const [durationMinutes, setDurationMinutes] = useState<number>(
    () => loadScopedDefenseConfig(scopeKey).durationMinutes
  );
  const [checks, setChecks] = useState<Record<string, boolean>>(
    () => loadScopedMiniGuideChecks(scopeKey)
  );
  const [showTips, setShowTips] = useState(false);
  const [inserted, setInserted] = useState(false);

  // Interactive rehearsal timer
  const [secondsLeft, setSecondsLeft] = useState<number>(
    () => loadScopedDefenseConfig(scopeKey).durationMinutes * 60
  );
  const [running, setRunning] = useState(false);

  const prevScopeRef = useRef(scopeKey);
  const hydratedScopeRef = useRef(scopeKey);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      const savedCfg = loadScopedDefenseConfig(scopeKey);
      setDurationMinutes(savedCfg.durationMinutes);
      setSecondsLeft(savedCfg.durationMinutes * 60);
      setRunning(false);
      setChecks(loadScopedMiniGuideChecks(scopeKey));
    }
  }, [scopeKey]);

  useEffect(() => {
    if (hydratedScopeRef.current !== scopeKey) {
      hydratedScopeRef.current = scopeKey;
      return;
    }
    saveScopedDefenseConfig(scopeKey, { durationMinutes });
  }, [scopeKey, durationMinutes]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const handleSelectDuration = (mins: number) => {
    setDurationMinutes(mins);
    setRunning(false);
    setSecondsLeft(mins * 60);
  };

  const toggleCheck = (id: string) => {
    setChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveScopedMiniGuideChecks(scopeKey, next);
      return next;
    });
  };

  const plan = useMemo(
    () =>
      buildDefenseSlidePlan({
        mode: config.mode,
        durationMinutes,
        locale: uiLocale,
        title: currentTitle,
        compass: config.compass,
      }),
    [config.mode, durationMinutes, uiLocale, currentTitle, config.compass]
  );

  const totalSeconds = durationMinutes * 60;
  const progressPct = totalSeconds > 0 ? Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100)) : 0;
  const checkedCount = DEFENSE_CHECKLIST_ITEMS.filter((item) => checks[item.id]).length;

  const plainExcerpt = useMemo(
    () =>
      docHtml
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 6000),
    [docHtml]
  );

  const handleInsertScript = () => {
    if (!onInsertHtml) return;
    onInsertHtml(formatDefenseScriptHtml(plan, uiLocale));
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1800);
  };

  return (
    <section
      className="rounded-lg border overflow-hidden text-sm"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Presentation className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[14px] text-[var(--text-ink)] truncate">
            {pick('Guia: Defesa Oral & Slides', 'Guide: Oral Defense & Slides')}
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="font-code text-[13px] text-[var(--text-subtle)] tabular-nums">
            {durationMinutes} min · ~{plan.totalSlides}
          </span>
          {open ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2.5 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Duration selector + Rehearsal timer */}
          <div
            className="rounded border p-2.5 space-y-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                {pick('Duração da apresentação', 'Talk duration')}
              </span>
              <div className="flex gap-1" role="group" aria-label={pick('Escolher duração da defesa', 'Select defense duration')}>
                {DEFENSE_DURATION_OPTIONS.map((mins) => {
                  const active = mins === durationMinutes;
                  return (
                    <button
                      key={mins}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectDuration(mins)}
                      className="px-1.5 py-0.5 rounded border text-[13px] font-code font-semibold whitespace-nowrap cursor-pointer tabular-nums"
                      style={{
                        backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        color: active ? '#FFFFFF' : 'var(--text-ink)',
                      }}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Timer bar */}
            <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[13px] text-[var(--text-subtle)]">
                    {pick('Cronómetro de ensaio', 'Rehearsal timer')}
                  </span>
                  <span
                    className="font-code text-base font-semibold tabular-nums"
                    style={{
                      color: secondsLeft === 0 ? 'var(--danger-ink)' : secondsLeft <= 60 ? 'var(--warn-ink)' : 'var(--text-ink)',
                    }}
                  >
                    {formatTimerClock(secondsLeft)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (secondsLeft === 0) setSecondsLeft(durationMinutes * 60);
                      setRunning((r) => !r);
                    }}
                    className="px-2 py-1 rounded border text-[13.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: running ? 'var(--bg-elevated)' : 'var(--accent-ink)',
                      borderColor: 'var(--accent-ink)',
                      color: running ? 'var(--accent-ink)' : '#FFFFFF',
                    }}
                  >
                    {running ? (
                      <>
                        <Pause className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{pick('Pausar', 'Pause')}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{secondsLeft === 0 ? pick('Repetir', 'Restart') : pick('Iniciar', 'Start')}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setSecondsLeft(durationMinutes * 60);
                    }}
                    aria-label={pick('Repor cronómetro', 'Reset timer')}
                    className="p-1 rounded border text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div
                className="w-full h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: secondsLeft === 0 ? 'var(--danger-ink)' : secondsLeft <= 60 ? 'var(--warn-ink)' : 'var(--accent-ink)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Slide-by-slide plan */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                {pick(
                  `Roteiro sugerido (~${plan.totalSlides} slides · ${plan.estimatedMinutesPerSlide} min/slide)`,
                  `Suggested script (~${plan.totalSlides} slides · ${plan.estimatedMinutesPerSlide} min/slide)`
                )}
              </span>
              {onInsertHtml && (
                <button
                  type="button"
                  onClick={handleInsertScript}
                  className="px-2 py-0.5 rounded border text-[13px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: inserted ? 'var(--ok-ink)' : 'var(--bg-surface)',
                    borderColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                    color: inserted ? '#FFFFFF' : 'var(--accent-ink)',
                  }}
                >
                  {inserted ? (
                    <>
                      <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Inserido', 'Inserted')}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{pick('Inserir roteiro no editor', 'Insert script in editor')}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <ol className="space-y-1.5">
              {plan.slides.map((slide) => (
                <li
                  key={slide.id}
                  className="rounded border p-2 space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[13.5px] text-[var(--text-ink)] leading-snug">
                      {slide.order}. {slide.title}
                    </span>
                    <span className="font-code text-[13px] text-[var(--accent-ink)] whitespace-nowrap shrink-0 tabular-nums">
                      {slide.minutes} min · {slide.slideCount} sl.
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--text-muted)] leading-snug">
                    {slide.speakingGoal}
                  </p>
                  <ul className="text-[13px] text-[var(--text-subtle)] space-y-0.5 pl-3 list-disc">
                    {slide.bulletPrompts.map((bp, idx) => (
                      <li key={idx}>{bp}</li>
                    ))}
                  </ul>
                  {slide.anchorNote && (
                    <p
                      className="text-[13px] text-[var(--text-ink)] px-1.5 py-1 rounded border leading-snug"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <strong className="font-semibold text-[var(--accent-ink)]">
                        {pick('Bússola: ', 'Compass: ')}
                      </strong>
                      {slide.anchorNote}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>

          {/* Posture & Tough Questions */}
          <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <button
              type="button"
              aria-expanded={showTips}
              onClick={() => setShowTips((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-[13.5px] font-semibold text-[var(--text-ink)] cursor-pointer hover:text-[var(--accent-ink)]"
            >
              <span>{pick('Postura, ritmo & respostas difíceis', 'Posture, pacing & tough questions')}</span>
              {showTips ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              )}
            </button>
            {showTips && (
              <div className="grid grid-cols-1 gap-1.5">
                {DEFENSE_POSTURE_TIPS.map((tip) => (
                  <div
                    key={tip.id}
                    className="rounded border p-2 space-y-0.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="font-semibold text-[13.5px] text-[var(--text-ink)]">
                      {uiLocale === 'en' ? tip.titleEn : tip.titlePt}
                    </div>
                    <p className="text-[13px] text-[var(--text-muted)] leading-snug">
                      {uiLocale === 'en' ? tip.bodyEn : tip.bodyPt}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Rehearsal checklist */}
          <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                {pick('Checklist de ensaio', 'Rehearsal checklist')}
              </span>
              <span className="font-code text-[13px] text-[var(--text-subtle)] tabular-nums">
                {checkedCount}/{DEFENSE_CHECKLIST_ITEMS.length}
              </span>
            </div>
            <div className="space-y-1">
              {DEFENSE_CHECKLIST_ITEMS.map((item) => {
                const checked = Boolean(checks[item.id]);
                return (
                  <label
                    key={item.id}
                    className="flex items-start gap-2 px-2 py-1.5 rounded border cursor-pointer hover:border-[var(--accent-ink)]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: checked ? 'var(--ok-ink)' : 'var(--border-hairline)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCheck(item.id)}
                      className="mt-0.5 accent-[var(--accent-ink)] cursor-pointer shrink-0"
                    />
                    <span
                      className={`text-[13.5px] leading-snug ${
                        checked ? 'line-through text-[var(--text-subtle)]' : 'text-[var(--text-ink)]'
                      }`}
                    >
                      {uiLocale === 'en' ? item.labelEn : item.labelPt}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Optional Stage AI Defense Coach */}
          <AiSuggestCard
            title={currentTitle}
            modeLabel={config.mode}
            objective={config.compass.generalObjective}
            excerptText={plan.slides.map((s) => `${s.order}. ${s.title} (${s.minutes}m)`).join('\n')}
            fullText={plainExcerpt}
            compactActionOnly="defense-coach"
            defaultOpen={false}
            headingLabel={pick('Tutor IA de Defesa Oral (Opcional)', 'Optional AI Defense Coach')}
            offlineHint={pick(
              'Use o roteiro cronometrado, as dicas de postura e a checklist de ensaio acima (100% offline).',
              'Use the timed script, posture tips, and rehearsal checklist above (100% offline).'
            )}
          />
        </div>
      )}
    </section>
  );
};
