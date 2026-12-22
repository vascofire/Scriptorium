import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Layers,
  Lightbulb,
  ListOrdered,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BrainstormCard,
  BrainstormCategory,
  BrainstormPrompt,
  IdealCardOrderResult,
} from '../../types/editor';
import { BRAINSTORM_CATEGORY_META } from '../../utils/writingAssistant';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface BrainstormPanelProps {
  useWideGrid: boolean;
  currentTitle: string;
  brainstormTopic: string;
  setBrainstormTopic: (topic: string) => void;
  ideaOrderMode: 'active' | 'auto';
  setIdeaOrderMode: (mode: 'active' | 'auto') => void;
  idealCardOrder: IdealCardOrderResult;
  idealRankById: Map<string, number>;
  brainstormPrompts: BrainstormPrompt[];
  ideaCategory: BrainstormCategory;
  setIdeaCategory: (cat: BrainstormCategory) => void;
  ideaText: string;
  setIdeaText: (text: string) => void;
  brainstormCards: BrainstormCard[];
  brainstormSchemeReason: string;
  onAddIdeaCard: (e: React.FormEvent) => void;
  onMoveIdeaCard: (idx: number, dir: -1 | 1) => void;
  onRemoveIdeaCard: (id: string) => void;
  onClearBoard: () => void;
  onApplyIdealOrder: () => void;
  onBuildBrainstormDraft: () => void;
  onSendIdeasToSchemeBuilder: () => void;
  hasCompassData?: boolean;
  onImportFromCompass?: () => void;
}

export const BrainstormPanel: React.FC<BrainstormPanelProps> = ({
  useWideGrid,
  currentTitle,
  brainstormTopic,
  setBrainstormTopic,
  ideaOrderMode,
  setIdeaOrderMode,
  idealCardOrder,
  idealRankById,
  brainstormPrompts,
  ideaCategory,
  setIdeaCategory,
  ideaText,
  setIdeaText,
  brainstormCards,
  brainstormSchemeReason,
  onAddIdeaCard,
  onMoveIdeaCard,
  onRemoveIdeaCard,
  onClearBoard,
  onApplyIdealOrder,
  onBuildBrainstormDraft,
  onSendIdeasToSchemeBuilder,
  hasCompassData = false,
  onImportFromCompass,
}) => {
  const { uiLocale, pick } = useUiLocale();

  return (
    <div className={useWideGrid ? 'grid grid-cols-2 gap-5 items-start' : 'space-y-3.5'}>
      <div className="space-y-3.5">
        <section className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="brainstormTopicInput"
              className="text-[14px] font-semibold text-[var(--text-subtle)] flex items-center gap-1"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
              <span>{pick('Tema ou assunto a explorar', 'Topic or subject to explore')}</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {hasCompassData && onImportFromCompass && (
                <button
                  type="button"
                  onClick={onImportFromCompass}
                  className="text-[13.5px] font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                  title={pick(
                    'Importar Problema, Hipótese e Objetivos da Bússola para o mural',
                    'Import Problem, Hypothesis & Objectives from Compass to board'
                  )}
                >
                  {pick('Importar da Bússola', 'Import from Compass')}
                </button>
              )}
              {currentTitle && (
                <button
                  type="button"
                  onClick={() => setBrainstormTopic(currentTitle)}
                  className="text-[13.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {pick('Usar título atual', 'Use current title')}
                </button>
              )}
            </div>
          </div>
          <input
            id="brainstormTopicInput"
            type="text"
            value={brainstormTopic}
            onChange={(e) => setBrainstormTopic(e.target.value)}
            placeholder={pick('Ex.: Os desafios da mobilidade urbana', 'E.g.: The challenges of urban mobility')}
            className="w-full px-2.5 py-1.5 rounded border text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-ink)',
            }}
          />
        </section>

        {/* Sequencing Strategy Selector */}
        <section
          className="p-2.5 rounded border space-y-1.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-semibold text-[var(--text-ink)] flex items-center gap-1.5">
              <ListOrdered className="w-3.5 h-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
              <span>{pick('Ordem ideal de apresentação', 'Ideal presentation order')}</span>
            </span>
            <select
              aria-label={pick('Critério de ordenação das sugestões', 'Suggestion ordering criterion')}
              value={ideaOrderMode}
              onChange={(e) => setIdeaOrderMode(e.target.value as 'active' | 'auto')}
              className="px-2 py-0.5 rounded border text-[13.5px] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-paper)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              <option value="active">{pick('Seguir estilo ativo', 'Follow active style')}</option>
              <option value="auto">{pick('Inferir pelos cartões', 'Infer from cards')}</option>
            </select>
          </div>
          <p className="text-[14px] text-[var(--text-muted)] leading-snug">
            {idealCardOrder.rationale}
          </p>
        </section>

        {/* Ordered Guided Provocation Angles */}
        <section className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
              {pick(
                `Sugestões na ordem recomendada (1º ao ${brainstormPrompts.length}º)`,
                `Suggestions in recommended order (1 to ${brainstormPrompts.length})`
              )}
            </h4>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {brainstormPrompts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setIdeaCategory(p.category);
                  setIdeaText(p.starter);
                }}
                className="w-full text-left p-2.5 rounded border hover:border-[var(--accent-ink)] transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: p.fromDiagnostic
                    ? 'var(--warn-ink)'
                    : 'var(--border-hairline)',
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[var(--accent-ink)]">
                    <span className="font-code mr-1.5 text-[var(--text-ink)]">
                      {uiLocale === 'en' ? `#${p.orderIndex}` : `${p.orderIndex}º`}
                    </span>
                    {p.label}
                  </span>
                  <span className="text-[13px] font-code text-[var(--text-subtle)] shrink-0">
                    {BRAINSTORM_CATEGORY_META[p.category].badge}
                    {p.covered ? pick(' · ✓ No mural', ' · ✓ On board') : ''}
                  </span>
                </div>
                {p.fromDiagnostic && (
                  <div className="text-[13px] font-semibold text-[var(--warn-ink)] mt-0.5">
                    {pick('Recomendado pela Revisão do texto atual', 'Recommended by current text Review')}
                  </div>
                )}
                <p className="text-[14px] text-[var(--text-ink)] mt-0.5 leading-snug">
                  {p.question}
                </p>
                <p className="text-[13.5px] text-[var(--text-subtle)] mt-1 leading-snug">
                  {pick('Porquê nesta posição:', 'Why in this position:')} {p.orderRationale}
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-3.5">
        {/* Quick Idea Card Composer */}
        <form
          onSubmit={onAddIdeaCard}
          className="p-2.5 rounded-md border space-y-2"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="ideaCategorySelect"
              className="text-[14px] font-semibold text-[var(--text-ink)]"
            >
              {pick('Novo cartão de ideia', 'New idea card')}
            </label>
            <select
              id="ideaCategorySelect"
              value={ideaCategory}
              onChange={(e) => setIdeaCategory(e.target.value as BrainstormCategory)}
              className="px-2 py-1 rounded border text-[14px] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-paper)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              {(Object.keys(BRAINSTORM_CATEGORY_META) as BrainstormCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {BRAINSTORM_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
          </div>
          <textarea
            id="ideaTextInput"
            rows={2}
            value={ideaText}
            onChange={(e) => setIdeaText(e.target.value)}
            placeholder={pick('Registe uma tese, razão, causa, facto público ou contraponto…', 'Record a thesis, reason, cause, public fact, or counterpoint…')}
            className="w-full px-2.5 py-1.5 rounded border text-sm resize-y"
            style={{
              backgroundColor: 'var(--bg-paper)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
          <button
            type="submit"
            disabled={!ideaText.trim()}
            className="w-full py-1.5 px-3 rounded text-sm font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{pick('Adicionar cartão ao mural', 'Add card to board')}</span>
          </button>
        </form>

        {/* Collected Idea Cards + Ideal Sequence Optimizer */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[14px] font-semibold text-[var(--text-subtle)]">
              {pick('Mural de ideias', 'Idea board')} ({brainstormCards.length})
            </h4>
            {brainstormCards.length > 0 && (
              <button
                type="button"
                onClick={onClearBoard}
                className="text-[13.5px] text-[var(--danger-ink)] hover:underline cursor-pointer"
              >
                {pick('Limpar mural', 'Clear board')}
              </button>
            )}
          </div>

          {brainstormCards.length === 0 ? (
            <p
              className="text-[14px] text-[var(--text-subtle)] p-2.5 rounded border border-dashed"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {pick(
                'Clique numa sugestão ordenada acima ou escreva ideias para organizar a sequência do artigo antes de redigir.',
                'Click an ordered suggestion above or write ideas to organize the article sequence before drafting.'
              )}
            </p>
          ) : (
            <>
              {/* Ideal Presentation Order Sequence Summary */}
              {idealCardOrder.sequenceSteps.length > 0 && (
                <div
                  className="p-2.5 rounded border space-y-1.5 text-[14px]"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: idealCardOrder.changed
                      ? 'var(--accent-ink)'
                      : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-ink)]">
                      {pick('Sequência sugerida', 'Suggested sequence')} ({idealCardOrder.schemeTitle.split('(')[0].trim()})
                    </span>
                    {!idealCardOrder.changed && (
                      <span className="font-code text-[13px] text-[var(--ok-ink)]">
                        {pick('✓ Ordem ideal', '✓ Ideal order')}
                      </span>
                    )}
                  </div>
                  <div className="text-[var(--text-muted)] leading-relaxed font-medium">
                    {idealCardOrder.sequenceSteps
                      .map((st, idx) => `${idx + 1}. ${st.label}${st.count > 1 ? ` (${st.count})` : ''}`)
                      .join(' → ')}
                  </div>
                  {idealCardOrder.changed && (
                    <button
                      type="button"
                      onClick={onApplyIdealOrder}
                      className="mt-1 w-full py-1.5 px-2.5 rounded border text-[14px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--accent-soft)]"
                      style={{
                        borderColor: 'var(--accent-ink)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      <ListOrdered className="w-3.5 h-3.5" />
                      <span>{pick('Aplicar ordem ideal ao mural', 'Apply ideal order to board')}</span>
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                {brainstormCards.map((card, idx) => {
                  const idealPos = idealRankById.get(card.id) ?? idx + 1;
                  const isOutOfOrder = idealPos !== idx + 1;
                  return (
                    <div
                      key={card.id}
                      className="p-2.5 rounded border text-sm space-y-1"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[13.5px] font-semibold text-[var(--accent-ink)]">
                          <span className="font-code text-[var(--text-subtle)] mr-1.5">
                            #{idx + 1}
                          </span>
                          <span>{BRAINSTORM_CATEGORY_META[card.category].badge}</span>
                          {isOutOfOrder && (
                            <span className="ml-1.5 font-normal text-[var(--warn-ink)]">
                              {pick(`· ideal ${idealPos}º`, `· ideal #${idealPos}`)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveIdeaCard(idx, -1)}
                            aria-label={pick('Mover ideia para cima', 'Move idea up')}
                            className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === brainstormCards.length - 1}
                            onClick={() => onMoveIdeaCard(idx, 1)}
                            aria-label={pick('Mover ideia para baixo', 'Move idea down')}
                            className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveIdeaCard(card.id)}
                            aria-label={pick('Remover cartão de ideia', 'Remove idea card')}
                            className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[14.5px] text-[var(--text-ink)] leading-snug">
                        {card.text}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div
                className="p-2.5 rounded border space-y-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <p className="text-[14px] text-[var(--text-muted)] leading-snug">
                  {brainstormSchemeReason}
                </p>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={onBuildBrainstormDraft}
                    className="w-full py-2 px-3 rounded text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
                    title={pick(
                      'Substitui o documento atual por um rascunho organizado na ordem ideal (pede confirmação se já houver texto)',
                      'Replaces the current document with an ordered draft (asks confirmation if you already have text)'
                    )}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{pick('Substituir esboço na ordem ideal', 'Replace outline in ideal order')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSendIdeasToSchemeBuilder}
                    className="w-full py-1.5 px-3 rounded border text-[14px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--bg-elevated)]"
                    style={{
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{pick('Preencher Oficina de Esquemas', 'Fill Outlines Workshop')}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
