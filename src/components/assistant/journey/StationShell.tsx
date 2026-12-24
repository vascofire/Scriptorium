import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import type { AssistantExperienceLevel } from '../../../types/editor';
import { STATION_PEDAGOGY } from '../../../data/journeyCatalog';
import type { JourneyStationId } from '../../../utils/journeyEngine';
import { useUiLocale } from '../../../contexts/UiLocaleContext';

interface StationShellProps {
  stationId: JourneyStationId;
  title: string;
  orderBadge?: string;
  experienceLevel: AssistantExperienceLevel;
  reviewReason?: string;
  prevStationId?: JourneyStationId;
  prevLabel?: string;
  nextStationId?: JourneyStationId;
  nextLabel?: string;
  onNavigate: (id: JourneyStationId) => void;
  onDismissReview?: () => void;
  onApplyTemplate?: (template: string) => void;
  children: React.ReactNode;
}

export const StationShell: React.FC<StationShellProps> = ({
  stationId,
  title,
  orderBadge,
  experienceLevel,
  reviewReason,
  prevStationId,
  prevLabel,
  nextStationId,
  nextLabel,
  onNavigate,
  onDismissReview,
  onApplyTemplate,
  children,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const en = uiLocale === 'en';
  const ped = STATION_PEDAGOGY[stationId];
  const isGuided = experienceLevel === 'iniciante';

  const [showWhy, setShowWhy] = useState(false);
  const [showExample, setShowExample] = useState(isGuided);
  const [showTechnique, setShowTechnique] = useState(false);

  React.useEffect(() => {
    setShowExample(experienceLevel === 'iniciante');
  }, [experienceLevel, stationId]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {/* Station header */}
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-[var(--text-ink)] leading-snug">
              {orderBadge ? `${orderBadge}. ` : ''}
              {title}
            </h2>
          </div>
          {ped && (
            <p className="text-[13.5px] text-[var(--text-muted)] leading-snug">
              {en ? ped.purposeEn : ped.purposePt}
            </p>
          )}
        </div>

        {/* Non-blocking ripple review notice */}
        {reviewReason && (
          <div
            className="p-2.5 rounded-md border flex items-start justify-between gap-2 text-[13px]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--warn-ink)',
              color: 'var(--text-ink)',
            }}
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--warn-ink)' }}
                aria-hidden="true"
              />
              <span className="leading-snug">{reviewReason}</span>
            </div>
            {onDismissReview && (
              <button
                type="button"
                onClick={onDismissReview}
                className="text-[12px] font-medium hover:underline cursor-pointer shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                {pick('Visto', 'OK')}
              </button>
            )}
          </div>
        )}

        {/* Calm pedagogical toggles (zero wall of text) */}
        {ped && (isGuided || ped.techniqueBehindPt) && (
          <div className="flex flex-wrap gap-1.5">
            {isGuided && (
              <button
                type="button"
                onClick={() => setShowWhy((v) => !v)}
                className="px-2 py-1 rounded border text-[12.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: showWhy ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  backgroundColor: showWhy ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  color: showWhy ? 'var(--accent-ink)' : 'var(--text-muted)',
                }}
              >
                <HelpCircle className="w-3 h-3" aria-hidden="true" />
                <span>{pick('Por que isto importa?', 'Why this matters')}</span>
                {showWhy ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}

            {(ped.weakExamplePt || ped.templatePt) && (
              <button
                type="button"
                onClick={() => setShowExample((v) => !v)}
                className="px-2 py-1 rounded border text-[12.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: showExample ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  backgroundColor: showExample ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  color: showExample ? 'var(--accent-ink)' : 'var(--text-muted)',
                }}
              >
                <Lightbulb className="w-3 h-3" aria-hidden="true" />
                <span>{pick('Ver exemplo (Fraco vs. Forte)', 'Example (Weak vs. Strong)')}</span>
                {showExample ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}

            {ped.techniqueBehindPt && (
              <button
                type="button"
                onClick={() => setShowTechnique((v) => !v)}
                className="px-2 py-1 rounded border text-[12.5px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{
                  borderColor: showTechnique ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  backgroundColor: showTechnique ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  color: showTechnique ? 'var(--accent-ink)' : 'var(--text-subtle)',
                }}
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>{pick('Ver a técnica por trás disto', 'See the method behind this')}</span>
              </button>
            )}
          </div>
        )}

        {showWhy && ped && (
          <div
            className="p-2.5 rounded-md border text-[13.5px] leading-snug text-[var(--text-ink)]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {en ? ped.whyMattersEn : ped.whyMattersPt}
          </div>
        )}

        {showExample && ped && (
          <div
            className="p-3 rounded-md border space-y-2 text-[13px]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {ped.weakExamplePt && (
              <div>
                <div className="font-semibold text-[12px] uppercase tracking-wide" style={{ color: 'var(--danger-ink)' }}>
                  {pick('Evitar (fraco)', 'Avoid (weak)')}
                </div>
                <p className="text-[var(--text-muted)] mt-0.5 leading-snug">
                  {en ? ped.weakExampleEn : ped.weakExamplePt}
                </p>
              </div>
            )}
            {ped.strongExamplePt && (
              <div>
                <div className="font-semibold text-[12px] uppercase tracking-wide" style={{ color: 'var(--ok-ink)' }}>
                  {pick('Preferir (forte)', 'Prefer (strong)')}
                </div>
                <p className="text-[var(--text-ink)] mt-0.5 leading-snug">
                  {en ? ped.strongExampleEn : ped.strongExamplePt}
                </p>
              </div>
            )}
            {ped.templatePt && (
              <div
                className="pt-2 border-t space-y-1.5"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="text-[12px] font-semibold text-[var(--text-subtle)]">
                  {pick('Molde genérico para adaptar:', 'Generic template to adapt:')}
                </div>
                <p className="font-editorial-prose italic text-[13.5px] text-[var(--text-ink)]">
                  {en ? ped.templateEn : ped.templatePt}
                </p>
                {onApplyTemplate && (
                  <button
                    type="button"
                    onClick={() => onApplyTemplate((en ? ped.templateEn : ped.templatePt) || '')}
                    className="text-[12.5px] font-semibold hover:underline cursor-pointer"
                    style={{ color: 'var(--accent-ink)' }}
                  >
                    {pick('Usar este molde', 'Use this template')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showTechnique && ped?.techniqueBehindPt && (
          <div
            className="p-2.5 rounded-md border text-[13px] text-[var(--text-muted)] leading-snug"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <strong className="text-[var(--text-ink)]">
              {pick('Base académica:', 'Academic basis:')}{' '}
            </strong>
            {en ? ped.techniqueBehindEn : ped.techniqueBehindPt}
          </div>
        )}

        {/* Active Station content */}
        <div className="space-y-3">{children}</div>
      </div>

      {/* Footer Prev / Next (non-linear navigation) */}
      {(prevStationId || nextStationId) && (
        <footer
          className="px-3 py-2 border-t flex items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {prevStationId ? (
            <button
              type="button"
              onClick={() => onNavigate(prevStationId)}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{prevLabel || pick('Anterior', 'Previous')}</span>
            </button>
          ) : (
            <span />
          )}

          {nextStationId && (
            <button
              type="button"
              onClick={() => onNavigate(nextStationId)}
              className="px-2.5 py-1 rounded text-[13px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer hover:opacity-95"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              <span>{nextLabel || pick('Próxima etapa', 'Next step')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </footer>
      )}
    </div>
  );
};
