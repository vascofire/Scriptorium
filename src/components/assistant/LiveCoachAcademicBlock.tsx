import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, ChevronDown, ChevronRight, Layers, LifeBuoy, Sparkles } from 'lucide-react';
import {
  ARGUMENTATION_SCHEMES,
  CARS_MOVES,
  EPISTEMIC_HEDGING_VERBS,
} from '../../data/academicCatalog';
import type { ProjectConfig } from '../../types/editor';
import {
  buildUnstuckSteps,
  evaluateCompassDrift,
  type UnstuckBlocker,
} from '../../utils/academicEngine';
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
  const [openSection, setOpenSection] = useState<'unstuck' | 'cars' | 'arg' | 'hedging' | null>('cars');
  const [argSchemeId, setArgSchemeId] = useState(ARGUMENTATION_SCHEMES[0].id);
  const [argSlots, setArgSlots] = useState<Record<string, string>>({});
  const [blocker, setBlocker] = useState<UnstuckBlocker | null>(null);
  const [timerLeft, setTimerLeft] = useState<number | null>(null);
  const timerRunning = timerLeft !== null && timerLeft > 0;

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerLeft((t) => (t === null ? null : Math.max(0, t - 1))), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const drift = evaluateCompassDrift(
    config.compass,
    headings,
    paragraphs,
    activeParagraphText,
    config.mode
  );

  const unstuckSteps = buildUnstuckSteps({
    compass: config.compass,
    drift,
    activeParagraphText,
    blocker,
  });
  const fmtTime = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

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

      {/* «Estou preso»: caminhos para destravar sem sair do rumo da bússola */}
      <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'unstuck' ? null : 'unstuck')}
          className="w-full px-3 py-2 flex items-center justify-between font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <span className="flex items-center gap-1.5">
            <LifeBuoy className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            Estou preso
          </span>
          {openSection === 'unstuck' ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        {openSection === 'unstuck' && (
          <div className="p-3 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <div>
              <div className="text-[11px] text-[var(--text-muted)] mb-1">O que está a bloquear? (opcional)</div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['dados', 'Faltam dados'],
                  ['leitura', 'Falta leitura'],
                  ['estrutura', 'Não sei a estrutura'],
                  ['decisao', 'Não sei decidir'],
                ] as [UnstuckBlocker, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBlocker(blocker === id ? null : id)}
                    aria-pressed={blocker === id}
                    className="px-2 py-1 rounded-md border text-[11px] cursor-pointer"
                    style={{
                      borderColor: blocker === id ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      backgroundColor: blocker === id ? 'var(--accent-ink)' : 'transparent',
                      color: blocker === id ? '#FFFFFF' : 'var(--text-ink)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <ol className="space-y-2">
              {unstuckSteps.map((step, i) => (
                <li key={step.id} className="p-2.5 rounded-lg border" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="font-semibold">{i + 1}. {step.title}</div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{step.body}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    {step.timerSeconds && (
                      <button
                        type="button"
                        onClick={() => setTimerLeft(timerRunning ? null : step.timerSeconds!)}
                        className="px-2 py-1 rounded-md border text-[11px] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {timerRunning ? `Parar (${fmtTime(timerLeft!)})` : timerLeft === 0 ? 'Tempo! Repetir' : 'Iniciar 5 min'}
                      </button>
                    )}
                    {step.insertHtml && (
                      <button
                        type="button"
                        onClick={() => onInsertTextOrHtml(step.insertHtml!)}
                        className="px-2 py-1 rounded-md border text-[11px] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        Inserir no texto
                      </button>
                    )}
                    <span className="text-[10px] text-[var(--text-subtle)]">
                      <SourceTag src={step.sourceRef} />
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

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
