import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Scale } from 'lucide-react';
import {
  CREATIVE_COMMONS_LICENSES,
  PLAGIARISM_TYPES_GUIDE,
} from '../../utils/onda3Rigour';
import { useUiLocale } from '../../contexts/UiLocaleContext';

export const PlagiarismAndCcCard: React.FC = () => {
  const { pick } = useUiLocale();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'plagio' | 'cc'>('plagio');

  return (
    <div
      className="rounded border overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Scale className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="text-[13.5px] font-semibold text-[var(--text-ink)] truncate">
            {pick('Tipos de Plágio & Licenças CC', 'Plagiarism Types & CC Licenses')}
          </span>
        </span>
        {open ? (
          <ChevronUp className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className="px-2.5 pb-2.5 pt-2 border-t space-y-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="flex rounded border overflow-hidden"
            style={{ borderColor: 'var(--border-hairline)' }}
            role="tablist"
            aria-label={pick('Guias rápidos de ética e licenciamento', 'Ethics and licensing quick guides')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'plagio'}
              onClick={() => setTab('plagio')}
              className="flex-1 py-1 text-[13px] font-medium cursor-pointer"
              style={{
                backgroundColor: tab === 'plagio' ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                color: tab === 'plagio' ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              {pick('3 Tipos de Plágio', '3 Plagiarism Types')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'cc'}
              onClick={() => setTab('cc')}
              className="flex-1 py-1 text-[13px] font-medium cursor-pointer"
              style={{
                backgroundColor: tab === 'cc' ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                color: tab === 'cc' ? '#FFFFFF' : 'var(--text-muted)',
              }}
            >
              {pick('Creative Commons (6)', 'Creative Commons (6)')}
            </button>
          </div>

          {tab === 'plagio' ? (
            <div className="space-y-1.5">
              {PLAGIARISM_TYPES_GUIDE.map((item) => (
                <div
                  key={item.id}
                  className="rounded border p-2 space-y-0.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="font-semibold text-[13.5px] text-[var(--text-ink)]">
                    {item.title}
                  </div>
                  <p className="text-[13px] text-[var(--text-muted)] leading-snug">
                    {item.definition}
                  </p>
                  <p className="text-[13px] text-[var(--ok-ink)] leading-snug">
                    <strong>{pick('Como evitar: ', 'How to avoid: ')}</strong>
                    {item.avoidTip}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[12.5px] text-[var(--text-subtle)] leading-snug">
                {pick(
                  'Da mais livre à mais restritiva — verifique antes de reutilizar figuras, dados ou textos abertos:',
                  'From most permissive to most restrictive — check before reusing open figures, datasets, or text:'
                )}
              </p>
              {CREATIVE_COMMONS_LICENSES.map((cc) => (
                <div
                  key={cc.code}
                  className="rounded border p-2 space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-code text-[13px] font-semibold text-[var(--accent-ink)]">
                      {cc.code}
                    </span>
                    <span className="text-[12.5px] text-[var(--text-subtle)]">
                      {cc.commercialOk ? pick('Comercial: sim', 'Commercial: yes') : pick('Comercial: não', 'Commercial: no')}
                      {' · '}
                      {cc.derivativesOk ? pick('Adaptar: sim', 'Remix: yes') : pick('Adaptar: não', 'Remix: no')}
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--text-muted)] leading-snug">
                    {cc.note}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
