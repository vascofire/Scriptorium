import React, { useState } from 'react';
import { AlertTriangle, BookOpen, ChevronDown, ChevronRight, Layers, Sparkles } from 'lucide-react';
import {
  ARGUMENTATION_SCHEMES,
  CARS_MOVES,
  EPISTEMIC_HEDGING_VERBS,
} from '../../data/academicCatalog';
import type { ProjectConfig } from '../../types/editor';
import { evaluateCompassDrift } from '../../utils/academicEngine';
import { SourceTag } from '../SourceTag';

interface LiveCoachAcademicBlockProps {
  config: ProjectConfig;
  headings: string[];
  paragraphs: string[];
  activeParagraphText: string;
  onInsertTextOrHtml: (html: string) => void;
}

export const LiveCoachAcademicBlock: React.FC<LiveCoachAcademicBlockProps> = ({
  config,
  headings,
  paragraphs,
  activeParagraphText,
  onInsertTextOrHtml,
}) => {
  const [openSection, setOpenSection] = useState<'cars' | 'arg' | 'hedging' | null>('cars');
  const [argSchemeId, setArgSchemeId] = useState(ARGUMENTATION_SCHEMES[0].id);
  const [argSlots, setArgSlots] = useState<Record<string, string>>({});

  const drift = evaluateCompassDrift(
    config.compass,
    headings,
    paragraphs,
    activeParagraphText,
    config.mode
  );

  const selectedArg =
    ARGUMENTATION_SCHEMES.find((s) => s.id === argSchemeId) || ARGUMENTATION_SCHEMES[0];

  const handleAssembleArgument = () => {
    const pieces = selectedArg.slots
      .map((s) => (argSlots[s.label] || '').trim())
      .filter(Boolean);
    if (pieces.length === 0) return;
    onInsertTextOrHtml(`<p>${pieces.join(' ')}</p>`);
    setArgSlots({});
  };

  return (
    <div className="space-y-2.5 text-xs mt-3 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
      {/* Anti-drift alert */}
      {drift.activeDriftWarning && (
        <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <div className="font-semibold">Alerta Anti-Desvio (Bússola)</div>
            <p className="text-[11px] mt-0.5">{drift.activeDriftWarning}</p>
          </div>
        </div>
      )}

      {/* CARS Model (Swales) Introduction Guide */}
      <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'cars' ? null : 'cars')}
          className="w-full px-3 py-2 flex items-center justify-between font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <span className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            Guia de Introdução Científica (Modelo CARS · Swales)
          </span>
          {openSection === 'cars' ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        {openSection === 'cars' && (
          <div className="p-3 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
            {CARS_MOVES.map((m) => (
              <div key={m.id} className="p-2 rounded border space-y-1.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}>
                <div className="font-semibold text-[var(--accent-ink)]">{m.title}</div>
                <p className="text-[11px] text-[var(--text-muted)]">{m.subtitle}</p>
                <div className="space-y-1">
                  {m.starters.map((st, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onInsertTextOrHtml(`<p>${st}</p>`)}
                      className="w-full text-left p-1.5 rounded border text-[11px] hover:border-[var(--accent-ink)] cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      title="Clique para inserir no editor"
                    >
                      + “{st}”
                    </button>
                  ))}
                </div>
                <div className="text-[10px] text-[var(--text-subtle)]"><SourceTag src={m.sourceRef} prefix="Fonte: " /></div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Plausible Argument Builder (Toulmin / Causal / Comparative) */}
      <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'arg' ? null : 'arg')}
          className="w-full px-3 py-2 flex items-center justify-between font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <span className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            Oficina de Argumentação Plausível (Toulmin / Causal)
          </span>
          {openSection === 'arg' ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        {openSection === 'arg' && (
          <div className="p-3 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <select
              value={argSchemeId}
              onChange={(e) => setArgSchemeId(e.target.value)}
              className="w-full p-1.5 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
            >
              {ARGUMENTATION_SCHEMES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--text-muted)]">{selectedArg.bestFor}</p>

            {selectedArg.slots.map((slot) => (
              <div key={slot.label}>
                <label className="block text-[11px] font-medium mb-0.5">{slot.label}</label>
                <input
                  type="text"
                  value={argSlots[slot.label] || ''}
                  onChange={(e) => setArgSlots((p) => ({ ...p, [slot.label]: e.target.value }))}
                  placeholder={slot.placeholder}
                  className="w-full p-1.5 rounded border text-xs"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                />
              </div>
            ))}

            <div className="flex items-center justify-between">
              <span className="text-[10px] text-[var(--text-subtle)]"><SourceTag src={selectedArg.sourceRef} /></span>
              <button
                type="button"
                onClick={handleAssembleArgument}
                className="px-3 py-1.5 rounded font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent-ink)' }}
              >
                Montar & Inserir Parágrafo
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Epistemic Hedging & Reporting Verbs */}
      <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'hedging' ? null : 'hedging')}
          className="w-full px-3 py-2 flex items-center justify-between font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            Verbos de Relato & Modalizadores Epistémicos
          </span>
          {openSection === 'hedging' ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        {openSection === 'hedging' && (
          <div className="p-3 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
            {EPISTEMIC_HEDGING_VERBS.map((cat) => (
              <div key={cat.id} className="space-y-1">
                <div className="font-semibold text-[11px]">{cat.label}</div>
                <p className="text-[10.5px] text-[var(--text-muted)]">{cat.purpose}</p>
                <div className="flex flex-wrap gap-1">
                  {cat.expressions.map((expr) => (
                    <button
                      key={expr}
                      type="button"
                      onClick={() => onInsertTextOrHtml(`${expr} `)}
                      className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:border-[var(--accent-ink)]"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                    >
                      {expr}
                    </button>
                  ))}
                </div>
                <div className="text-[10.5px] italic text-[var(--text-subtle)]">
                  Ex.: “{cat.example}”
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
