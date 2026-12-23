import React, { useState } from 'react';
import { AlertTriangle, BookOpenCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { STUDY_METHOD_TIPS } from '../../../data/journeyCatalog';
import type { StudyCardItem } from '../../../utils/journeyEngine';
import { useUiLocale } from '../../../contexts/UiLocaleContext';

interface StudyWorkGuideCardProps {
  studyCards: StudyCardItem[];
  fragilePoints: string[];
}

export const StudyWorkGuideCard: React.FC<StudyWorkGuideCardProps> = ({
  studyCards,
  fragilePoints,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const en = uiLocale === 'en';
  const [openCardId, setOpenCardId] = useState<string>('problema');
  const [showTips, setShowTips] = useState(true);

  return (
    <section
      aria-label={pick('Como estudar o teu trabalho', 'How to study your work')}
      className="rounded-lg border p-3 space-y-3"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <BookOpenCheck className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <h3 className="text-[14.5px] font-semibold text-[var(--text-ink)]">
            {pick('Como estudar o teu trabalho', 'How to study your work')}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowTips((v) => !v)}
          className="text-[12px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer shrink-0"
        >
          {showTips ? pick('Ocultar roteiro', 'Hide steps') : pick('Ver roteiro', 'Show steps')}
        </button>
      </div>

      {showTips && (
        <ol className="space-y-1.5">
          {STUDY_METHOD_TIPS.map((tip) => (
            <li
              key={tip.id}
              className="p-2 rounded border text-[13px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="font-semibold text-[var(--text-ink)]">
                {en ? tip.titleEn : tip.titlePt}
              </div>
              <p className="text-[var(--text-muted)] leading-snug mt-0.5">
                {en ? tip.bodyEn : tip.bodyPt}
              </p>
            </li>
          ))}
        </ol>
      )}

      {/* 5 Study Cards pulled from real document */}
      <div className="space-y-1.5">
        <div className="text-[13px] font-semibold text-[var(--text-ink)]">
          {pick('As 5 fichas do teu trabalho', 'Your 5 core study cards')}
        </div>
        {studyCards.map((card) => {
          const isOpen = openCardId === card.id;
          return (
            <div
              key={card.id}
              className="rounded border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenCardId(isOpen ? '' : card.id)}
                className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left text-[13px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                <span>{card.title}</span>
                {isOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                )}
              </button>
              {isOpen && (
                <div
                  className="px-2.5 pb-2.5 pt-1.5 border-t space-y-1.5 text-[13px]"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <p className="text-[var(--text-muted)] leading-snug">{card.prompt}</p>
                  <div
                    className="p-2 rounded border text-[13px] text-[var(--text-ink)] leading-snug"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <span className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)] block mb-0.5">
                      {pick('O que tens no teu trabalho:', 'From your document:')}
                    </span>
                    {card.yourAnchor}
                  </div>
                  <p className="text-[12.5px] text-[var(--accent-ink)] leading-snug">
                    <strong>{pick('Dica: ', 'Tip: ')}</strong>
                    {card.tip}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Fragile points derived automatically from real document gaps */}
      {fragilePoints.length > 0 && (
        <div
          className="p-2.5 rounded border space-y-1.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--warn-ink)',
          }}
        >
          <div
            className="text-[12.5px] font-semibold flex items-center gap-1.5"
            style={{ color: 'var(--warn-ink)' }}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{pick('Pontos frágeis para rever antes da banca', 'Fragile points to prepare first')}</span>
          </div>
          <ul className="space-y-1 text-[12.5px] text-[var(--text-ink)] list-disc pl-4">
            {fragilePoints.map((pt, i) => (
              <li key={i} className="leading-snug">
                {pt}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
