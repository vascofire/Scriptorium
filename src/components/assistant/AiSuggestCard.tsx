import React, { useEffect, useState } from 'react';
import { Bot, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';

export type AiSuggestAction = 'clarity' | 'reverse-outline' | 'jury-questions' | 'argument-check';

interface AiSuggestCardProps {
  title: string;
  modeLabel: string;
  objective?: string;
  excerptText: string;
  fullText: string;
  compactActionOnly?: AiSuggestAction;
  headingLabel?: string;
}

export const AiSuggestCard: React.FC<AiSuggestCardProps> = ({
  title,
  modeLabel,
  objective,
  excerptText,
  fullText,
  compactActionOnly,
  headingLabel = 'Consultor IA (Opcional)',
}) => {
  const [open, setOpen] = useState(Boolean(compactActionOnly));
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [available, setAvailable] = useState(false);
  const [loadingAction, setLoadingAction] = useState<AiSuggestAction | null>(null);
  const [resultText, setResultText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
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
  }, []);

  const runAction = async (action: AiSuggestAction) => {
    const sourceText =
      action === 'clarity' || action === 'argument-check'
        ? excerptText.trim() || fullText.trim()
        : fullText.trim() || excerptText.trim();

    if (!sourceText) {
      setErrorMsg('Escreva primeiro algum texto no editor para obter uma análise.');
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
          locale: 'pt',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.message || 'O consultor IA não está disponível neste momento.'
        );
        return;
      }
      setResultText(data?.suggestion || '');
    } catch {
      setErrorMsg('Sem ligação ao servidor local para análise IA.');
    } finally {
      setLoadingAction(null);
    }
  };

  const actions: { id: AiSuggestAction; label: string }[] = [
    { id: 'clarity', label: 'Clareza e Estilo' },
    { id: 'argument-check', label: 'Solidez (Toulmin)' },
    { id: 'reverse-outline', label: 'Esquema Reverso IA' },
    { id: 'jury-questions', label: 'Perguntas de Banca IA' },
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
          <span>{headingLabel}</span>
        </span>
        <span className="flex items-center gap-1.5 text-[10px] font-normal text-[var(--text-subtle)]">
          <span>{!statusLoaded ? '…' : available ? 'Pronto' : 'Offline'}</span>
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </span>
      </button>

      {open && (
        <div className="p-3 space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
            Apoio diagnóstico não-autoritário: não altera o texto automaticamente nem inventa referências bibliográficas.
          </p>

          {statusLoaded && !available && (
            <div
              className="p-2 rounded border text-[11px] text-[var(--text-muted)]"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              Sem chave Gemini configurada no servidor. Todas as ferramentas locais (normas, citações, argumentos e banca) continuam a funcionar normalmente offline.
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
                <span>{loadingAction === act.id ? 'A analisar…' : act.label}</span>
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
