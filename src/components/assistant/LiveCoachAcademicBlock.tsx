import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  LifeBuoy,
  Plus,
  Scale,
} from 'lucide-react';
import { CARS_MOVES, DEFAULT_WORK_MODES, PHASE_WRITING_FLOWS, SOURCE_REFS } from '../../data/academicCatalog';
import { PHASE_BEGINNER_TIPS } from '../../data/onda2GuideData';
import type { AcademicPhaseId, AssistantExperienceLevel, ProjectConfig } from '../../types/editor';
import {
  buildUnstuckSteps,
  detectActiveAcademicPhase,
  evaluateCompassDrift,
  type UnstuckBlocker,
} from '../../utils/academicEngine';
import { getHypothesisGuidance } from '../../utils/mentorEngine';
import { SourceTag } from '../SourceTag';
import { AiSuggestCard } from './AiSuggestCard';
import { GlossaryPopover } from './GlossaryPopover';
import { TsacParagraphCard } from './TsacParagraphCard';
import { WritingSessionCard } from './WritingSessionCard';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import type { WritingPhase } from '../../utils/onda1Audit';
import { getLocalizedWorkMode } from '../../utils/i18n';

interface LiveCoachAcademicBlockProps {
  config: ProjectConfig;
  currentTitle?: string;
  currentWordCount?: number;
  headings: string[];
  paragraphs: string[];
  precedingHeading: string;
  activeParagraphText: string;
  experienceLevel?: AssistantExperienceLevel;
  writingPhase?: WritingPhase;
  onInsertTextOrHtml: (html: string) => void;
  onOpenPhaseGuide?: () => void;
  onOpenArgueTab?: () => void;
  hideDriftAlert?: boolean;
  requestedCoachAction?: { section: 'tsac' | 'unstuck' | 'phase'; signal: number } | null;
}

export const LiveCoachAcademicBlock: React.FC<LiveCoachAcademicBlockProps> = ({
  config,
  currentTitle = '',
  currentWordCount = 0,
  headings,
  paragraphs,
  precedingHeading,
  activeParagraphText,
  experienceLevel = 'avancado',
  writingPhase = 'review',
  onInsertTextOrHtml,
  onOpenPhaseGuide,
  onOpenArgueTab,
  hideDriftAlert = false,
  requestedCoachAction = null,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const detectedPhase = useMemo(
    () => detectActiveAcademicPhase(precedingHeading, headings),
    [precedingHeading, headings]
  );

  const [openSection, setOpenSection] = useState<'unstuck' | 'phase' | null>(null);
  const [tsacOpenSignal, setTsacOpenSignal] = useState(0);
  const [manualPhase, setManualPhase] = useState<AcademicPhaseId | null>(null);
  const [blocker, setBlocker] = useState<UnstuckBlocker | null>(null);
  const [timerLeft, setTimerLeft] = useState<number | null>(null);
  const [showDriftWhy, setShowDriftWhy] = useState(false);
  const timerRunning = timerLeft !== null && timerLeft > 0;

  useEffect(() => {
    setManualPhase(null);
  }, [detectedPhase]);

  useEffect(() => {
    if (!requestedCoachAction) return;
    if (requestedCoachAction.section === 'tsac') {
      setTsacOpenSignal(requestedCoachAction.signal);
    } else if (requestedCoachAction.section === 'unstuck') {
      setOpenSection('unstuck');
    } else if (requestedCoachAction.section === 'phase') {
      setOpenSection('phase');
    }
  }, [requestedCoachAction]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(
      () => setTimerLeft((t) => (t === null ? null : Math.max(0, t - 1))),
      1000
    );
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const activePhaseId = manualPhase || detectedPhase;
  const activePhase =
    PHASE_WRITING_FLOWS.find((p) => p.id === activePhaseId) || PHASE_WRITING_FLOWS[0];

  const hypGuidance = getHypothesisGuidance(config.methodology, uiLocale);

  const phaseAnchor = useMemo(() => {
    const q = config.compass.researchQuestion.trim();
    const h = config.compass.hypothesis.trim();
    const g = config.compass.generalObjective.trim();
    const p = config.compass.problem.trim();

    if (activePhaseId === 'introducao') {
      if (q) return { label: pick('Pergunta de Partida', 'Research Question'), text: q };
      if (h) return { label: hypGuidance.skeletonPrefix, text: h };
      if (p) return { label: pick('Problema', 'Problem'), text: p };
    }
    if (activePhaseId === 'metodologia') {
      if (h) return { label: hypGuidance.skeletonPrefix, text: h };
      if (g) return { label: pick('Objetivo Geral', 'General Objective'), text: g };
    }
    if (activePhaseId === 'discussao' || activePhaseId === 'conclusao') {
      if (h) return { label: hypGuidance.skeletonPrefix, text: h };
      if (q) return { label: pick('Pergunta de Partida', 'Research Question'), text: q };
      if (g) return { label: pick('Objetivo Geral', 'General Objective'), text: g };
    }
    if (g) return { label: pick('Objetivo Geral', 'General Objective'), text: g };
    if (q) return { label: pick('Pergunta de Partida', 'Research Question'), text: q };
    if (h) return { label: hypGuidance.skeletonPrefix, text: h };
    return null;
  }, [activePhaseId, config.compass, hypGuidance.skeletonPrefix, pick]);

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

  return (
    <div
      className="space-y-2.5 text-sm mt-3 pt-3 border-t"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      {/* 1-Click Compass Anchor for Current Phase */}
      {phaseAnchor && (
        <div
          className="p-2.5 rounded-lg border space-y-1.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[14px] flex items-center gap-1.5 text-[var(--text-ink)]">
              <Compass className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
              <span>
                {pick('Âncora em', 'Anchor in')} {activePhase.shortTitle} · {phaseAnchor.label}
              </span>
            </span>
            <button
              type="button"
              onClick={() =>
                onInsertTextOrHtml(`<p><strong>[${phaseAnchor.label}]</strong> ${phaseAnchor.text}</p>`)
              }
              className="px-2 py-0.5 rounded border text-[13.5px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--accent-soft)] shrink-0"
              style={{
                borderColor: 'var(--accent-ink)',
                color: 'var(--accent-ink)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>{pick('Inserir no cursor', 'Insert at cursor')}</span>
            </button>
          </div>
          <p className="text-[14px] text-[var(--text-muted)] line-clamp-2 leading-snug">
            {phaseAnchor.text}
          </p>
        </div>
      )}

      {/* Onda 2: Contextual Beginner Tip for Detected Phase */}
      {experienceLevel === 'iniciante' && (() => {
        const tip = PHASE_BEGINNER_TIPS[activePhaseId];
        if (!tip) return null;
        return (
          <div
            className="p-2.5 rounded-lg border space-y-1.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[14px] text-[var(--accent-ink)] inline-flex items-center gap-1 min-w-0">
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{uiLocale === 'en' ? tip.titleEn : tip.titlePt}</span>
                {tip.glossaryTermId && <GlossaryPopover termId={tip.glossaryTermId} />}
              </span>
              {onOpenPhaseGuide && (
                <button
                  type="button"
                  onClick={onOpenPhaseGuide}
                  className="text-[13px] font-medium text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {pick('Ver exemplos →', 'See examples →')}
                </button>
              )}
            </div>
            <p className="text-[14px] text-[var(--text-muted)] leading-snug">
              {uiLocale === 'en' ? tip.bodyEn : tip.bodyPt}
            </p>
          </div>
        );
      })()}

      {/* Anti-drift alert (suppressed if MentorNextStepCard already shows it) */}
      {!hideDriftAlert && drift.activeDriftWarning && (
        <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold">{pick('Alerta Anti-Desvio (Bússola)', 'Anti-Drift Alert (Compass)')}</div>
              <button
                type="button"
                onClick={() => setShowDriftWhy((v) => !v)}
                aria-expanded={showDriftWhy}
                className="px-1.5 py-0.5 rounded border border-amber-400 text-[13px] font-medium text-amber-900 hover:bg-amber-100 cursor-pointer shrink-0"
              >
                {pick('Porquê?', 'Why?')}
              </button>
            </div>
            <p className="text-[14px]">{drift.activeDriftWarning}</p>
            {showDriftWhy && (
              <div className="pt-1 border-t border-amber-300 text-[13px] text-amber-900 space-y-0.5">
                <div>
                  {pick(
                    'Cada parágrafo deve articular-se com a pergunta central e os objetivos definidos na Bússola.',
                    'Each paragraph should connect clearly to your central question and Compass objectives.'
                  )}
                </div>
                <div>
                  <SourceTag src={SOURCE_REFS.BOOTH_CRAFT} prefix={pick('Fonte: ', 'Source: ')} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Onda 2: TSAC Paragraph Studio & Section Verb Tense (AJE) */}
      <TsacParagraphCard
        activeParagraphText={activeParagraphText}
        phaseId={activePhaseId}
        phaseLabel={activePhase.shortTitle}
        writingPhase={writingPhase}
        openSignal={tsacOpenSignal}
        onInsertHtml={onInsertTextOrHtml}
      />

      {/* «Estou preso»: caminhos para destravar sem sair do rumo da bússola */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'unstuck' ? null : 'unstuck')}
          className="w-full px-3 py-2 flex items-center justify-between font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <span className="flex items-center gap-1.5">
            <LifeBuoy className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
            {pick('Estou preso', "I'm Stuck")}
          </span>
          {openSection === 'unstuck' ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>
        {openSection === 'unstuck' && (
          <div className="p-3 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <div>
              <div className="text-[14px] text-[var(--text-muted)] mb-1">
                {pick('O que está a bloquear? (opcional)', 'What is blocking you? (optional)')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['dados', pick('Faltam dados', 'Missing data')],
                  ['leitura', pick('Falta leitura', 'Need more reading')],
                  ['estrutura', pick('Não sei a estrutura', 'Unsure on structure')],
                  ['decisao', pick('Não sei decidir', 'Hard to decide')],
                ] as [UnstuckBlocker, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBlocker(blocker === id ? null : id)}
                    aria-pressed={blocker === id}
                    className="px-2 py-1 rounded-md border text-[14px] cursor-pointer"
                    style={{
                      borderColor:
                        blocker === id ? 'var(--accent-ink)' : 'var(--border-hairline)',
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
                <li
                  key={step.id}
                  className="p-2.5 rounded-lg border"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="font-semibold">
                    {i + 1}. {step.title}
                  </div>
                  <p className="text-[14px] text-[var(--text-muted)] mt-0.5">{step.body}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    {step.timerSeconds && (
                      <button
                        type="button"
                        onClick={() => setTimerLeft(timerRunning ? null : step.timerSeconds!)}
                        className="px-2 py-1 rounded-md border text-[14px] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {timerRunning
                          ? `${pick('Parar', 'Stop')} (${fmtTime(timerLeft!)})`
                          : timerLeft === 0
                          ? pick('Tempo! Repetir', "Time's up! Repeat")
                          : pick('Iniciar 5 min', 'Start 5 min')}
                      </button>
                    )}
                    {step.insertHtml && (
                      <button
                        type="button"
                        onClick={() => onInsertTextOrHtml(step.insertHtml!)}
                        className="px-2 py-1 rounded-md border text-[14px] cursor-pointer"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {pick('Inserir no texto', 'Insert into text')}
                      </button>
                    )}
                    <span className="text-[13px] text-[var(--text-subtle)]">
                      <SourceTag src={step.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Contextual All-6-Phases Guide (auto-synced to cursor; includes CARS on Introduction) */}
      <div
        className="rounded-lg border overflow-hidden"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <button
          type="button"
          aria-expanded={openSection === 'phase'}
          onClick={() => setOpenSection(openSection === 'phase' ? null : 'phase')}
          className="w-full px-3 py-2 flex items-center justify-between font-semibold cursor-pointer gap-2"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <span className="flex items-center gap-1.5 min-w-0 truncate">
            <BookOpen className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
            <span className="truncate">{pick('Guia da Fase:', 'Phase Guide:')} {activePhase.shortTitle}</span>
          </span>
          {openSection === 'phase' ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>

        {openSection === 'phase' && (
          <div className="p-3 space-y-2.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
            {/* Quick switcher across all 6 phases */}
            <div className="grid grid-cols-2 gap-1">
              {PHASE_WRITING_FLOWS.map((p) => {
                const selected = p.id === activePhase.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setManualPhase(p.id)}
                    className="px-1.5 py-1 rounded border text-[13px] font-semibold truncate cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--accent-ink)' : 'var(--bg-elevated)',
                      borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      color: selected ? '#FFFFFF' : 'var(--text-ink)',
                    }}
                  >
                    {p.order}. {p.shortTitle}
                  </button>
                );
              })}
            </div>

            <p className="text-[14px] text-[var(--text-muted)] leading-snug">
              {activePhase.goalSummary}
            </p>

            {/* Show CARS Moves explicitly when on Introduction */}
            {activePhase.id === 'introducao' ? (
              <div className="space-y-2">
                {CARS_MOVES.map((m) => (
                  <div
                    key={m.id}
                    className="p-2 rounded border space-y-1.5"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-elevated)',
                    }}
                  >
                    <div className="font-semibold text-[var(--accent-ink)]">{m.title}</div>
                    <p className="text-[14px] text-[var(--text-muted)]">{m.subtitle}</p>
                    <div className="space-y-1">
                      {m.starters.map((st, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onInsertTextOrHtml(`<p>${st}</p>`)}
                          className="w-full text-left p-1.5 rounded border text-[14px] hover:border-[var(--accent-ink)] cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                          title={pick('Clique para inserir no editor', 'Click to insert in editor')}
                        >
                          + “{st}”
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <ul className="space-y-1 text-[14px] text-[var(--text-ink)]">
                  {activePhase.essentialMoves.map((mv, idx) => (
                    <li
                      key={idx}
                      className="p-1.5 rounded border"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {mv}
                    </li>
                  ))}
                </ul>

                <div className="space-y-1">
                  {activePhase.starters.map((st, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onInsertTextOrHtml(`<p>${st.text}</p>`)}
                      className="w-full text-left p-1.5 rounded border text-[14px] hover:border-[var(--accent-ink)] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                      title={pick('Clique para inserir no editor', 'Click to insert in editor')}
                    >
                      <span className="block font-semibold text-[13px] text-[var(--accent-ink)]">
                        + {st.label}
                      </span>
                      “{st.text}”
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[13px] text-[var(--text-subtle)]">
                <SourceTag src={activePhase.sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
              </span>
              {onOpenPhaseGuide && (
                <button
                  type="button"
                  onClick={onOpenPhaseGuide}
                  className="text-[14px] font-semibold text-[var(--accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{pick('Abrir fluxo em Planejar → Fases', 'Open flow in Plan → Phases')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <WritingSessionCard currentWordCount={currentWordCount} />

      <AiSuggestCard
        title={currentTitle}
        modeLabel={(() => {
          const found = DEFAULT_WORK_MODES.find((m) => m.id === config.mode);
          return found ? getLocalizedWorkMode(uiLocale, found.id, found).name : config.mode;
        })()}
        objective={config.compass.generalObjective}
        excerptText={activeParagraphText}
        fullText={paragraphs.join('\n\n')}
      />

      {/* Dedicated link into the Argumentar tab (Walton, Toulmin & Hedging) */}
      {onOpenArgueTab && (
        <button
          type="button"
          onClick={onOpenArgueTab}
          className="w-full p-2.5 rounded-lg border flex items-center justify-between gap-2 text-left hover:border-[var(--accent-ink)] transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Scale className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-semibold text-[var(--text-ink)]">
                {pick('Oficina Argumentar (Walton · Toulmin · Cautela)', 'Argument Studio (Walton · Toulmin · Hedging)')}
              </span>
              <span className="block text-[13.5px] text-[var(--text-muted)] truncate">
                {pick(
                  'Avalie a força lógica do parágrafo e responda às Questões Críticas',
                  'Evaluate paragraph logical strength and answer Critical Questions'
                )}
              </span>
            </span>
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
