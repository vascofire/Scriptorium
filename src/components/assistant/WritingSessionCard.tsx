import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Pause, Play, RotateCcw, Target, Timer } from 'lucide-react';
import type { SessionGoalState } from '../../types/editor';
import { loadSessionState, saveSessionState } from '../../utils/projectStorage';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface WritingSessionCardProps {
  currentWordCount: number;
}

export const WritingSessionCard: React.FC<WritingSessionCardProps> = ({ currentWordCount }) => {
  const { pick, t } = useUiLocale();
  const [open, setOpen] = useState(false);
  const mountedAtRef = useRef<number>(Date.now());
  const [hadSavedBaseline] = useState<boolean>(() => loadSessionState().sessionStartWords > 0);
  const [calibrated, setCalibrated] = useState<boolean>(() => loadSessionState().sessionStartWords > 0);
  const [sessionState, setSessionState] = useState<SessionGoalState>(() => {
    const loaded = loadSessionState();
    return {
      ...loaded,
      sessionStartWords:
        loaded.sessionStartWords > 0 ? loaded.sessionStartWords : currentWordCount,
    };
  });
  const [secondsLeft, setSecondsLeft] = useState(() => sessionState.presetMinutes * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (
      !calibrated &&
      !hadSavedBaseline &&
      !running &&
      currentWordCount > 0 &&
      sessionState.sessionStartWords === 0 &&
      Date.now() - mountedAtRef.current < 2000
    ) {
      setCalibrated(true);
      setSessionState((prev) => ({
        ...prev,
        sessionStartWords: currentWordCount,
      }));
    }
  }, [calibrated, hadSavedBaseline, running, currentWordCount, sessionState.sessionStartWords]);

  useEffect(() => {
    saveSessionState(sessionState);
  }, [sessionState]);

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

  const handleSelectPreset = (minutes: 15 | 25 | 45) => {
    setRunning(false);
    setSecondsLeft(minutes * 60);
    setSessionState((prev) => ({
      ...prev,
      presetMinutes: minutes,
      lastUpdatedAt: Date.now(),
    }));
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(sessionState.presetMinutes * 60);
    setSessionState((prev) => ({
      ...prev,
      sessionStartWords: currentWordCount,
      lastUpdatedAt: Date.now(),
    }));
  };

  const wordsWritten = Math.max(0, currentWordCount - sessionState.sessionStartWords);
  const wordGoal = Math.max(50, sessionState.wordGoal || 300);
  const pct = Math.min(100, Math.round((wordsWritten / wordGoal) * 100));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="rounded-lg border overflow-hidden"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-3 py-2 flex items-center justify-between font-semibold cursor-pointer"
        style={{ backgroundColor: 'var(--bg-elevated)' }}
      >
        <span className="flex items-center gap-1.5">
          <Timer className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
          <span>{t('session.title')} ({mm}:{ss})</span>
        </span>
        <span className="flex items-center gap-2 text-[10.5px] font-normal text-[var(--text-subtle)]">
          <span>
            +{wordsWritten}/{wordGoal} {pick('pal.', 'w.')}
          </span>
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </span>
      </button>

      {open && (
        <div className="p-3 space-y-2.5 text-xs" style={{ backgroundColor: 'var(--bg-surface)' }}>
          {/* Preset duration & timer controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {([15, 25, 45] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleSelectPreset(mins)}
                  className="px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      sessionState.presetMinutes === mins
                        ? 'var(--accent-ink)'
                        : 'var(--bg-elevated)',
                    borderColor:
                      sessionState.presetMinutes === mins
                        ? 'var(--accent-ink)'
                        : 'var(--border-hairline)',
                    color: sessionState.presetMinutes === mins ? '#FFFFFF' : 'var(--text-ink)',
                  }}
                >
                  {mins}m
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-code text-sm font-semibold text-[var(--text-ink)]">
                {mm}:{ss}
              </span>
              <button
                type="button"
                onClick={() => setRunning((v) => !v)}
                aria-label={running ? pick('Pausar temporizador', 'Pause timer') : pick('Iniciar temporizador', 'Start timer')}
                className="px-2 py-1 rounded text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-ink)' }}
              >
                {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{running ? t('session.pause') : t('session.start')}</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                aria-label={t('session.reset')}
                title={pick('Reiniciar temporizador e base de palavras', 'Reset timer and word baseline')}
                className="p-1 rounded border cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Non-punitive word goal */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <label htmlFor="sessionWordGoalInput" className="flex items-center gap-1 text-[var(--text-muted)]">
                <Target className="w-3 h-3 text-[var(--accent-ink)]" />
                <span>{pick('Meta gentil da sessão (palavras):', 'Gentle session goal (words):')}</span>
              </label>
              <input
                id="sessionWordGoalInput"
                type="number"
                min={50}
                max={5000}
                step={50}
                value={sessionState.wordGoal}
                onChange={(e) =>
                  setSessionState((prev) => ({
                    ...prev,
                    wordGoal: Math.max(50, Number(e.target.value) || 300),
                    lastUpdatedAt: Date.now(),
                  }))
                }
                className="w-16 px-1.5 py-0.5 rounded border text-right font-code text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </div>
            <div
              className="w-full h-1.5 rounded overflow-hidden"
              style={{ backgroundColor: 'var(--border-hairline)' }}
            >
              <div
                className="h-full transition-all"
                style={{
                  width: `${pct}%`,
                  backgroundColor: pct >= 100 ? 'var(--ok-ink)' : 'var(--accent-ink)',
                }}
              />
            </div>
            <div className="text-[10.5px] text-[var(--text-subtle)]">
              {secondsLeft === 0
                ? pick(
                    'Sessão concluída! Faça uma pausa breve ou registe onde retomar.',
                    'Session complete! Take a short break or note where to resume.'
                  )
                : pct >= 100
                ? pick(
                    `Meta atingida (+${wordsWritten} palavras líquidas nesta sessão).`,
                    `Goal reached (+${wordsWritten} net words this session).`
                  )
                : pick(
                    `${wordsWritten} de ${wordGoal} palavras (${pct}%) · sem penalizações se parar antes.`,
                    `${wordsWritten} of ${wordGoal} words (${pct}%) · stop anytime without penalty.`
                  )}
            </div>
          </div>

          {/* Resume cue */}
          <div>
            <label
              htmlFor="sessionResumeNote"
              className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
            >
              {t('session.resumeNote')}
            </label>
            <input
              id="sessionResumeNote"
              type="text"
              value={sessionState.nextStepNote}
              onChange={(e) =>
                setSessionState((prev) => ({
                  ...prev,
                  nextStepNote: e.target.value,
                  lastUpdatedAt: Date.now(),
                }))
              }
              placeholder={t('session.resumePlaceholder')}
              className="w-full px-2 py-1.5 rounded border text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
