import React, { useEffect, useState } from 'react';
import { Bot, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import {
  AI_PREFS_CHANGED_EVENT,
  loadAiPreferences,
  resolveActiveModel,
  resolveActiveProvider,
  type AiPreferences,
} from '../../utils/aiProviders';

export type AiSuggestAction =
  | 'clarity'
  | 'reverse-outline'
  | 'jury-questions'
  | 'argument-check'
  | 'topic-refine'
  | 'question-check'
  | 'objective-align'
  | 'abstract-check'
  | 'defense-coach';

interface AiSuggestCardProps {
  title: string;
  modeLabel: string;
  objective?: string;
  excerptText: string;
  fullText: string;
  compactActionOnly?: AiSuggestAction;
  headingLabel?: string;
  offlineHint?: string;
  defaultOpen?: boolean;
}

export const AiSuggestCard: React.FC<AiSuggestCardProps> = ({
  title,
  modeLabel,
  objective,
  excerptText,
  fullText,
  compactActionOnly,
  headingLabel,
  offlineHint,
  defaultOpen,
}) => {
  const { uiLocale, pick, t } = useUiLocale();
  const resolvedHeading = headingLabel ?? pick('Consultor IA (Opcional)', 'Optional AI Advisor');
  const [open, setOpen] = useState(
    defaultOpen !== undefined ? defaultOpen : Boolean(compactActionOnly)
  );
  const [aiPrefs, setAiPrefs] = useState<AiPreferences>(() => loadAiPreferences());
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [available, setAvailable] = useState(false);
  const [loadingAction, setLoadingAction] = useState<AiSuggestAction | null>(null);
  const [resultText, setResultText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeProvider = resolveActiveProvider(aiPrefs);
  const activeModel = resolveActiveModel(aiPrefs);

  useEffect(() => {
    const onPrefsChanged = () => setAiPrefs(loadAiPreferences());
    window.addEventListener(AI_PREFS_CHANGED_EVENT, onPrefsChanged);
    return () => window.removeEventListener(AI_PREFS_CHANGED_EVENT, onPrefsChanged);
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      providerId: activeProvider.id,
      baseUrl: activeProvider.baseUrl,
      apiKeyEnvVar: activeProvider.apiKeyEnvVar,
      isLocal: String(activeProvider.isLocal),
      requiresKey: String(activeProvider.requiresKey),
    });
    fetch(`/api/ai/status?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((data: { available?: boolean }) => {
        if (!active) return;
        setAvailable(Boolean(data?.available));
        setStatusLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setAvailable(false);
        setStatusLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [
    activeProvider.id,
    activeProvider.baseUrl,
    activeProvider.apiKeyEnvVar,
    activeProvider.isLocal,
    activeProvider.requiresKey,
  ]);

  const runAction = async (action: AiSuggestAction) => {
    const sourceText =
      action === 'reverse-outline' || action === 'jury-questions'
        ? fullText.trim() || excerptText.trim()
        : excerptText.trim() || fullText.trim();

    if (!sourceText) {
      setErrorMsg(
        pick(
          'Escreva primeiro algum texto no editor para obter uma análise.',
          'Write some text in the editor first to run an analysis.'
        )
      );
      return;
    }

    setLoadingAction(action);
    setErrorMsg(null);
    setResultText(null);
    try {
      const res = await fetch('/api/ai/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          text: sourceText,
          title,
          modeLabel,
          objective,
          locale: uiLocale,
          providerId: activeProvider.id,
          model: activeModel,
          baseUrl: activeProvider.baseUrl,
          protocol: activeProvider.protocol,
          apiKeyEnvVar: activeProvider.apiKeyEnvVar,
          requiresKey: activeProvider.requiresKey,
          isLocal: activeProvider.isLocal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.message ||
            pick(
              'O consultor IA não está disponível neste momento.',
              'The AI advisor is unavailable right now.'
            )
        );
        return;
      }
      setResultText(data?.suggestion || '');
    } catch {
      setErrorMsg(
        pick(
          'Sem ligação ao servidor local para análise IA.',
          'Unable to reach the local server for AI analysis.'
        )
      );
    } finally {
      setLoadingAction(null);
    }
  };

  const actions: { id: AiSuggestAction; label: string }[] = [
    { id: 'clarity', label: t('ai.clarityBtn') },
    { id: 'argument-check', label: t('ai.argumentBtn') },
    { id: 'reverse-outline', label: t('ai.reverseOutlineBtn') },
    { id: 'jury-questions', label: t('ai.juryQuestionsBtn') },
    { id: 'topic-refine', label: pick('Avaliar & refinar tema', 'Assess & narrow topic') },
    { id: 'question-check', label: pick('Verificar pergunta', 'Check question') },
    { id: 'objective-align', label: pick('Alinhar objetivos', 'Align objectives') },
    { id: 'abstract-check', label: pick('Auditar resumo', 'Audit abstract') },
    { id: 'defense-coach', label: pick('Treinar defesa oral', 'Coach oral defense') },
  ];

  const visibleActions = compactActionOnly
    ? actions.filter((a) => a.id === compactActionOnly)
    : actions;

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
          <Bot className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
          <span>{resolvedHeading}</span>
        </span>
        <span className="flex items-center gap-1.5 text-[10px] font-normal text-[var(--text-subtle)]">
          <span>{!statusLoaded ? '…' : available ? pick('Pronto', 'Ready') : 'Offline'}</span>
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </span>
      </button>

      {open && (
        <div className="p-3 space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
            {t('ai.subtitle')}
            <span className="block text-[10px] text-[var(--text-subtle)] mt-0.5 font-code truncate">
              {activeProvider.name} · {activeModel || pick('modelo padrão', 'default model')}
            </span>
          </p>

          {statusLoaded && !available && (
            <div
              className="p-2 rounded border text-[11px] text-[var(--text-muted)] space-y-1"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              <p>{t('ai.offlineNotice')}</p>
              {offlineHint && (
                <p className="text-[10.5px] text-[var(--text-subtle)]">{offlineHint}</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {visibleActions.map((act) => (
              <button
                key={act.id}
                type="button"
                disabled={!available || loadingAction !== null}
                onClick={() => runAction(act.id)}
                className="px-2.5 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 hover:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-ink)',
                }}
              >
                <Sparkles className="w-3 h-3 text-[var(--accent-ink)]" />
                <span>{loadingAction === act.id ? t('ai.analyzing') : act.label}</span>
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="p-2 rounded border border-amber-300 bg-amber-50 text-amber-950 text-[11px]">
              {errorMsg}
            </div>
          )}

          {resultText && (
            <div
              className="p-2.5 rounded border text-[11px] whitespace-pre-wrap leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--accent-ink)',
                color: 'var(--text-ink)',
              }}
            >
              {resultText}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
