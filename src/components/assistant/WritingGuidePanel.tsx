import React from 'react';
import { BookMarked } from 'lucide-react';
import { BEST_PRACTICES, GRAMMAR_CARDS } from '../../data/editorialData';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface WritingGuidePanelProps {
  highlightedGrammarTitle: string | null;
}

export const WritingGuidePanel: React.FC<WritingGuidePanelProps> = ({
  highlightedGrammarTitle,
}) => {
  const { pick } = useUiLocale();

  return (
    <div className="space-y-4">
      <section className="space-y-2">
        <h4 className="text-[11px] font-semibold text-[var(--text-subtle)]">
          {pick('Lembretes Gramaticais do Guia', 'Guide Grammar Reminders')}
        </h4>
        <div className="space-y-2">
          {GRAMMAR_CARDS.map((card) => {
            const isHighlighted = highlightedGrammarTitle === card.title;
            return (
              <details
                key={card.title}
                open={isHighlighted || undefined}
                className="rounded border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: isHighlighted ? 'var(--accent-ink)' : 'var(--border-hairline)',
                }}
              >
                <summary className="px-2.5 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer flex items-center justify-between">
                  <span>{card.title}</span>
                  <span className="font-code text-[10px] text-[var(--text-subtle)]">
                    {card.chapter}
                  </span>
                </summary>
                <div
                  className="px-2.5 pb-2.5 pt-2 border-t text-[11.5px] space-y-1.5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <p className="text-[var(--text-muted)]">{card.summary}</p>
                  <ul className="space-y-1 text-[var(--text-ink)] font-editorial-prose italic">
                    {card.examples.map((ex) => (
                      <li key={ex}>“{ex}”</li>
                    ))}
                  </ul>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <h4 className="text-[11px] font-semibold text-[var(--text-subtle)] flex items-center gap-1.5">
          <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{pick('12 Boas Práticas de Redação', '12 Writing Best Practices')}</span>
        </h4>
        <div className="space-y-1.5">
          {BEST_PRACTICES.map((tip, i) => (
            <div
              key={tip.id}
              className="p-2.5 rounded border text-xs space-y-1"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-ink)]">
                  {String(i + 1).padStart(2, '0')}. {tip.title}
                </span>
                <span className="font-code text-[10px] text-[var(--text-subtle)] shrink-0">
                  {tip.chapter}
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                {tip.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
