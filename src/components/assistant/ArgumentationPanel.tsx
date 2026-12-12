import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ARGUMENTATION_SCHEMES,
  EPISTEMIC_HEDGING_VERBS,
  PHASE_WRITING_FLOWS,
  WALTON_ARGUMENT_SCHEMES,
} from '../../data/academicCatalog';
import {
  assembleArgumentParagraph,
  detectActiveAcademicPhase,
  evaluateArgumentStrength,
} from '../../utils/academicEngine';
import { SourceTag } from '../SourceTag';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface ArgumentationPanelProps {
  activeParagraphText: string;
  precedingHeading: string;
  headings: string[];
  expanded?: boolean;
  onInsertHtml: (html: string) => void;
  onInsertConnector: (term: string) => void;
}

type SchemeFamily = 'walton' | 'classicos';

export const ArgumentationPanel: React.FC<ArgumentationPanelProps> = ({
  activeParagraphText,
  precedingHeading,
  headings,
  expanded = false,
  onInsertHtml,
  onInsertConnector,
}) => {
  const { pick } = useUiLocale();
  const activePhase = useMemo(
    () => detectActiveAcademicPhase(precedingHeading, headings),
    [precedingHeading, headings]
  );

  const strength = useMemo(
    () => evaluateArgumentStrength(activeParagraphText),
    [activeParagraphText]
  );

  const [family, setFamily] = useState<SchemeFamily>('walton');
  const [waltonId, setWaltonId] = useState<string>(WALTON_ARGUMENT_SCHEMES[0].id);
  const [classicId, setClassicId] = useState<string>(ARGUMENTATION_SCHEMES[0].id);
  const [slots, setSlots] = useState<Record<string, string>>({});
  const [leadExpression, setLeadExpression] = useState<string>('');
  const [checkedCqs, setCheckedCqs] = useState<Record<string, boolean>>({});

  const activeWalton =
    WALTON_ARGUMENT_SCHEMES.find((w) => w.id === waltonId) || WALTON_ARGUMENT_SCHEMES[0];
  const activeClassic =
    ARGUMENTATION_SCHEMES.find((s) => s.id === classicId) || ARGUMENTATION_SCHEMES[0];

  const currentSlots = family === 'walton' ? activeWalton.slots : activeClassic.slots;
  const assembledPreview = useMemo(() => {
    const pieces = currentSlots.map((s) => slots[s.label] || '');
    return assembleArgumentParagraph(pieces, leadExpression);
  }, [currentSlots, slots, leadExpression]);

  const handleInsertAssembled = () => {
    if (!assembledPreview.trim()) return;
    onInsertHtml(`<p>${assembledPreview}</p>`);
    setSlots({});
    setLeadExpression('');
  };

  const toggleCq = (idx: number) => {
    const key = `${activeWalton.id}:${idx}`;
    setCheckedCqs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activePhaseLabel =
    PHASE_WRITING_FLOWS.find((p) => p.id === activePhase)?.shortTitle || pick('Introdução', 'Introduction');

  return (
    <div className={expanded ? 'max-w-5xl mx-auto w-full space-y-4 text-xs' : 'space-y-3.5 text-xs'}>
      {/* 1. Live Argumentative X-Ray of the Active Paragraph */}
      <section
        className="p-3 rounded-lg border space-y-2"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor:
            strength.absoluteClaimsFound.length > 0 ? 'var(--warn-ink)' : 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-[var(--text-ink)] flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>{pick('Raio-X argumentativo do parágrafo', 'Paragraph Argumentative X-Ray')}</span>
          </h3>
          <span className="font-code text-[11px] font-semibold text-[var(--accent-ink)]">
            {strength.score}/100
          </span>
        </div>

        {/* Visual score bar */}
        <div
          className="h-1.5 w-full rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--bg-canvas)' }}
        >
          <div
            className="h-full transition-all"
            style={{
              width: `${strength.score}%`,
              backgroundColor:
                strength.score >= 75
                  ? 'var(--ok-ink)'
                  : strength.score >= 45
                  ? 'var(--accent-ink)'
                  : 'var(--warn-ink)',
            }}
          />
        </div>

        <p className="text-[11px] text-[var(--text-muted)] leading-snug">{strength.summary}</p>

        <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[10.5px]">
          {[
            { ok: strength.hasClaim, label: pick('Alegação clara', 'Clear claim') },
            { ok: strength.hasEvidenceOrCitation, label: pick('Evidência / Citação', 'Evidence / Citation') },
            { ok: strength.hasConnectorOrWarrant, label: pick('Garantia lógica', 'Logical warrant') },
            { ok: strength.hasHedgingOrQualifier, label: pick('Cautela epistémica', 'Epistemic hedging') },
          ].map((item) => (
            <div
              key={item.label}
              className="px-2 py-1 rounded border flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: item.ok ? 'var(--ok-ink)' : 'var(--border-hairline)',
                color: item.ok ? 'var(--text-ink)' : 'var(--text-muted)',
              }}
            >
              {item.ok ? (
                <CheckCircle2 className="w-3 h-3 text-[var(--ok-ink)] shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="w-3 h-3 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{item.label}</span>
            </div>
          ))}
        </div>

        {strength.absoluteClaimsFound.length > 0 && (
          <div className="p-2 rounded border border-amber-300 bg-amber-50 text-amber-950 text-[11px] flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {pick('Expressão categórica detetada:', 'Absolute claim detected:')}{' '}
              <strong>{strength.absoluteClaimsFound.join(', ')}</strong>.{' '}
              {pick('Utilize um modalizador abaixo.', 'Use a hedging modifier below.')}
            </span>
          </div>
        )}
      </section>

      {/* 2. Constructor Family Switcher: Walton Schemes vs Classical Toulmin/Causal */}
      <section
        className="p-3 rounded-lg border space-y-2.5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[var(--text-ink)] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>{pick('Construtor de Argumentos', 'Argument Builder')}</span>
          </span>
          <span className="text-[10px] text-[var(--text-subtle)]">
            {pick('Fase atual:', 'Current phase:')} {activePhaseLabel}
          </span>
        </div>

        <div
          className="grid grid-cols-2 p-0.5 rounded-md border text-[11px]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
          role="tablist"
          aria-label={pick('Família de esquemas argumentativos', 'Argument scheme family')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={family === 'walton'}
            onClick={() => setFamily('walton')}
            className={`py-1.5 px-2 rounded font-semibold cursor-pointer transition-colors ${
              family === 'walton'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {pick('Esquemas de Walton (6)', 'Walton Schemes (6)')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={family === 'classicos'}
            onClick={() => setFamily('classicos')}
            className={`py-1.5 px-2 rounded font-semibold cursor-pointer transition-colors ${
              family === 'classicos'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {pick('Toulmin & Clássicos (3)', 'Toulmin & Classics (3)')}
          </button>
        </div>

        {family === 'walton' ? (
          <div className="space-y-2.5">
            <div>
              <label htmlFor="waltonSchemeSelect" className="block text-[10.5px] text-[var(--text-subtle)] mb-1">
                {pick('Esquema de argumentação plausível (Walton)', 'Plausible argumentation scheme (Walton)')}
              </label>
              <select
                id="waltonSchemeSelect"
                value={waltonId}
                onChange={(e) => {
                  setWaltonId(e.target.value);
                  setSlots({});
                }}
                className="w-full p-1.5 rounded border text-xs cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                {WALTON_ARGUMENT_SCHEMES.map((w) => {
                  const recommended = w.bestUsedIn.includes(activePhase);
                  return (
                    <option key={w.id} value={w.id}>
                      {recommended ? '★ ' : ''}
                      {w.name}
                    </option>
                  );
                })}
              </select>
            </div>

            <p className="text-[11px] text-[var(--text-muted)] leading-snug">{activeWalton.summary}</p>

            {/* Logical structure of premises + conclusion */}
            <div
              className="p-2 rounded border space-y-1 text-[10.5px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {activeWalton.premisePattern.map((p, idx) => (
                <div key={idx} className="text-[var(--text-muted)]">
                  {p}
                </div>
              ))}
              <div className="font-semibold text-[var(--accent-ink)]">
                {activeWalton.conclusionPattern}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div>
              <label htmlFor="classicSchemeSelect" className="block text-[10.5px] text-[var(--text-subtle)] mb-1">
                {pick('Estrutura retórica (Toulmin / Causal / Comparativa)', 'Rhetorical structure (Toulmin / Causal / Comparative)')}
              </label>
              <select
                id="classicSchemeSelect"
                value={classicId}
                onChange={(e) => {
                  setClassicId(e.target.value);
                  setSlots({});
                }}
                className="w-full p-1.5 rounded border text-xs cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                {ARGUMENTATION_SCHEMES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">{activeClassic.bestFor}</p>
          </div>
        )}

        {/* Slot inputs shared by both families */}
        <div className="space-y-2 pt-1">
          {currentSlots.map((slot) => (
            <div key={slot.label}>
              <label className="block text-[11px] font-semibold text-[var(--text-ink)] mb-0.5">
                {slot.label}
              </label>
              {'hint' in slot && (
                <div className="text-[10px] text-[var(--text-subtle)] mb-0.5">{slot.hint}</div>
              )}
              <input
                type="text"
                value={slots[slot.label] || ''}
                onChange={(e) => setSlots((p) => ({ ...p, [slot.label]: e.target.value }))}
                placeholder={slot.placeholder}
                className="w-full p-1.5 rounded border text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
            </div>
          ))}

          <div>
            <label htmlFor="leadHedgingInput" className="block text-[10.5px] text-[var(--text-subtle)] mb-0.5">
              {pick('Abertura com verbo de relato / cautela (opcional)', 'Opening with reporting verb / hedge (optional)')}
            </label>
            <input
              id="leadHedgingInput"
              type="text"
              value={leadExpression}
              onChange={(e) => setLeadExpression(e.target.value)}
              placeholder={pick('Ex.: Os resultados sugerem que · Conforme...', 'E.g., Results suggest that · According to...')}
              className="w-full p-1.5 rounded border text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          {assembledPreview && (
            <div
              className="p-2 rounded border text-[11px] text-[var(--text-ink)] leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent-ink)',
              }}
            >
              <span className="block text-[10px] font-semibold text-[var(--accent-ink)] mb-0.5">
                {pick('Pré-visualização do parágrafo:', 'Paragraph preview:')}
              </span>
              {assembledPreview}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[10px] text-[var(--text-subtle)]">
              <SourceTag
                src={family === 'walton' ? activeWalton.sourceRef : activeClassic.sourceRef}
                prefix={pick('Fonte: ', 'Source: ')}
              />
            </span>
            <button
              type="button"
              disabled={!assembledPreview.trim()}
              onClick={handleInsertAssembled}
              className="px-3 py-1.5 rounded font-semibold text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              {pick('Montar & Inserir Parágrafo', 'Assemble & Insert Paragraph')}
            </button>
          </div>
        </div>
      </section>

      {/* 3. Walton Critical Questions Audit */}
      {family === 'walton' && (
        <section
          className="p-3 rounded-lg border space-y-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-semibold text-[var(--text-ink)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
              <span>{pick('Questões Críticas de Walton (Defesa contra objeções)', 'Walton Critical Questions (Defense against objections)')}</span>
            </h4>
            <span className="font-code text-[10px] text-[var(--text-subtle)]">
              {
                activeWalton.criticalQuestions.filter(
                  (_, idx) => checkedCqs[`${activeWalton.id}:${idx}`]
                ).length
              }
              /{activeWalton.criticalQuestions.length}
            </span>
          </div>
          <p className="text-[10.5px] text-[var(--text-muted)]">
            {pick(
              'A banca usará estas perguntas para testar a solidez do esquema escolhido. Confirme cada ponto no seu texto:',
              'Reviewers will use these questions to test your chosen scheme. Confirm each point in your draft:'
            )}
          </p>
          <div className="space-y-1.5">
            {activeWalton.criticalQuestions.map((cq, idx) => {
              const checked = Boolean(checkedCqs[`${activeWalton.id}:${idx}`]);
              return (
                <label
                  key={idx}
                  className="flex items-start gap-2 p-2 rounded border cursor-pointer hover:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: checked ? 'var(--ok-ink)' : 'var(--border-hairline)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCq(idx)}
                    className="mt-0.5 accent-[var(--accent-ink)] cursor-pointer shrink-0"
                  />
                  <span className="text-[11px] text-[var(--text-ink)] leading-snug">{cq}</span>
                </label>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Epistemic Hedging & Reporting Verbs */}
      <section
        className="p-3 rounded-lg border space-y-2.5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold text-[var(--text-ink)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>{pick('Verbos de Relato & Modalizadores Epistémicos', 'Reporting Verbs & Epistemic Hedging')}</span>
          </h4>
        </div>
        {EPISTEMIC_HEDGING_VERBS.map((cat) => (
          <div key={cat.id} className="space-y-1">
            <div className="font-semibold text-[11px] text-[var(--text-ink)]">{cat.label}</div>
            <p className="text-[10.5px] text-[var(--text-muted)]">{cat.purpose}</p>
            <div className="flex flex-wrap gap-1">
              {cat.expressions.map((expr) => (
                <button
                  key={expr}
                  type="button"
                  onClick={() => onInsertConnector(expr)}
                  title={pick('Inserir no cursor (clique) · ou use no construtor acima', 'Insert at cursor (click) · or use in builder above')}
                  className="px-2 py-0.5 rounded border text-[11px] cursor-pointer hover:border-[var(--accent-ink)] hover:text-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  {expr}
                </button>
              ))}
            </div>
            <div className="text-[10.5px] italic text-[var(--text-subtle)]">
              {pick('Ex.:', 'E.g.:')} “{cat.example}”
            </div>
          </div>
        ))}
        <div className="text-[10px] text-[var(--text-subtle)] pt-0.5">
          <SourceTag src={EPISTEMIC_HEDGING_VERBS[0].sourceRef} prefix={pick('Fonte: ', 'Source: ')} />
        </div>
      </section>
    </div>
  );
};
