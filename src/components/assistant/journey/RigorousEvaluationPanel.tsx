import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Compass,
  Link2,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Tag,
  X,
  XCircle,
} from 'lucide-react';
import {
  getSemanticRoleLabel,
  type ItemEvaluation,
  type RigorousDocumentEvaluation,
  type SectionEvaluation,
  type SemanticBlockRole,
  type TaggedEntrySummary,
} from '../../../utils/rigorousEvaluation';
import {
  applyRigorPreset,
  getPresetLabel,
  type EvaluationCalibrationConfig,
  type RigorPresetId,
  type SectionCalibrationOverride,
} from '../../../utils/evaluationCalibration';
import { useUiLocale } from '../../../contexts/UiLocaleContext';

export type RigorousEvalTab = 'section' | 'global' | 'map' | 'calibration';

interface RigorousEvaluationPanelProps {
  open: boolean;
  initialTab?: RigorousEvalTab;
  evaluation: RigorousDocumentEvaluation;
  calibration?: EvaluationCalibrationConfig;
  onChangeCalibration?: (
    updater:
      | EvaluationCalibrationConfig
      | ((prev: EvaluationCalibrationConfig) => EvaluationCalibrationConfig)
  ) => void;
  onResetCalibration?: () => void;
  onClose: () => void;
  onJumpToParagraph?: (paragraphIndex: number) => void;
  onJumpToTaggedRole?: (role: SemanticBlockRole, occurrenceIndex: number) => void;
  onOpenSectionStation?: () => void;
}

function scoreColor(score: number): string {
  if (score >= 75) return 'var(--ok-ink)';
  if (score >= 45) return 'var(--warn-ink)';
  return 'var(--error-ink, #B42318)';
}

function originBadgeLabel(
  origin: 'explicit' | 'auto' | 'missing',
  pick: <T>(pt: T, en: T) => T
): string {
  if (origin === 'explicit') return pick('Confirmada', 'Confirmed');
  if (origin === 'auto') return pick('Automática', 'Auto-detected');
  return pick('Em falta', 'Missing');
}

function sourceLabel(
  source: ItemEvaluation['source'],
  pick: <T>(pt: T, en: T) => T
): string {
  if (source === 'explicit-text') return pick('No texto', 'In text');
  if (source === 'subsection-fallback') return pick('Subsecção', 'Subsection');
  if (source === 'compass-only') return pick('Só planeamento', 'Plan only');
  return pick('Em falta', 'Missing');
}

const ItemCard: React.FC<{
  item: ItemEvaluation;
  onJumpToParagraph?: (paragraphIndex: number) => void;
  onJumpToTaggedRole?: (role: SemanticBlockRole, occurrenceIndex: number) => void;
}> = ({ item, onJumpToParagraph, onJumpToTaggedRole }) => {
  const { pick } = useUiLocale();
  const [expanded, setExpanded] = useState(item.score < 70);

  return (
    <div
      className="rounded border overflow-hidden"
      style={{
        borderColor: 'var(--border-hairline)',
        backgroundColor: 'var(--bg-canvas)',
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[12.5px] font-semibold text-[var(--text-ink)]">
              {item.label}
            </span>
            <span className="text-[10.5px] font-medium text-[var(--text-subtle)]">
              {sourceLabel(item.source, pick)}
            </span>
          </div>
          <div className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
            {item.feedback}
          </div>
        </div>
        <span
          className="text-[13px] font-code font-bold tabular-nums shrink-0"
          style={{ color: scoreColor(item.score) }}
        >
          {item.score}%
        </span>
      </button>

      {expanded && (
        <div
          className="px-2.5 py-2 border-t space-y-1.5"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {item.criteria.map((c) => (
            <div key={c.id} className="flex items-start gap-1.5 text-[11.5px]">
              {c.passed ? (
                <CheckCircle2
                  className="w-3.5 h-3.5 shrink-0 mt-0.5"
                  style={{ color: 'var(--ok-ink)' }}
                />
              ) : (
                <XCircle
                  className="w-3.5 h-3.5 shrink-0 mt-0.5"
                  style={{ color: 'var(--warn-ink)' }}
                />
              )}
              <div className="min-w-0">
                <div className="font-medium text-[var(--text-ink)]">{c.label}</div>
                <div className="text-[var(--text-muted)]">{c.detail}</div>
              </div>
            </div>
          ))}
          {(item.source === 'explicit-text' && onJumpToTaggedRole) ? (
            <button
              type="button"
              onClick={() => onJumpToTaggedRole(item.role, 0)}
              className="mt-1 text-[11.5px] font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--accent-ink)' }}
            >
              {pick('Ir ao bloco etiquetado →', 'Jump to tagged block →')}
            </button>
          ) : item.paragraphIndex !== null && onJumpToParagraph ? (
            <button
              type="button"
              onClick={() => onJumpToParagraph(item.paragraphIndex!)}
              className="mt-1 text-[11.5px] font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--accent-ink)' }}
            >
              {pick('Ir ao parágrafo no editor →', 'Jump to paragraph →')}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
};

export const RigorousEvaluationPanel: React.FC<RigorousEvaluationPanelProps> = ({
  open,
  initialTab = 'section',
  evaluation,
  calibration,
  onChangeCalibration,
  onResetCalibration,
  onClose,
  onJumpToParagraph,
  onJumpToTaggedRole,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [tab, setTab] = useState<RigorousEvalTab>(initialTab);
  const [selectedSectionRole, setSelectedSectionRole] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSelectedSectionRole(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const focusedSection: SectionEvaluation | null =
    (selectedSectionRole && evaluation.sections.find((s) => s.role === selectedSectionRole)) ||
    evaluation.activeSection ||
    evaluation.sections[0] ||
    null;

  const sectionTaggedEntries = evaluation.taggedEntries.filter((e) => e.kind === 'heading');
  const itemTaggedEntries = evaluation.taggedEntries.filter((e) => e.kind !== 'heading');

  const updateSectionOverride = (
    role: string,
    patch: Partial<SectionCalibrationOverride>
  ) => {
    if (!onChangeCalibration) return;
    onChangeCalibration((prev) => ({
      ...prev,
      preset: 'personalizado',
      sectionOverrides: {
        ...prev.sectionOverrides,
        [role]: {
          ...(prev.sectionOverrides[role] || {}),
          ...patch,
        },
      },
    }));
  };

  const renderTaggedRow = (entry: TaggedEntrySummary) => (
    <button
      key={`${entry.role}-${entry.occurrenceIndex}`}
      type="button"
      onClick={() => {
        if (onJumpToTaggedRole) {
          onJumpToTaggedRole(entry.role, entry.occurrenceIndex);
        } else if (entry.paragraphIndex >= 0 && onJumpToParagraph) {
          onJumpToParagraph(entry.paragraphIndex);
        }
      }}
      className="w-full rounded border px-2.5 py-1.5 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors flex items-start justify-between gap-2"
      style={{
        borderColor: 'var(--border-hairline)',
        backgroundColor: 'var(--bg-canvas)',
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[12px] font-semibold text-[var(--accent-ink)]">
            {entry.label}
          </span>
          <span className="text-[10px] font-code text-[var(--text-subtle)] uppercase">
            {entry.kind === 'heading'
              ? pick('Título', 'Heading')
              : entry.kind === 'list_item'
              ? pick('Lista', 'List item')
              : entry.kind === 'blockquote'
              ? pick('Citação', 'Quote')
              : pick('Parágrafo', 'Paragraph')}
          </span>
        </div>
        <div className="text-[11.5px] text-[var(--text-ink)] truncate mt-0.5">
          {entry.excerpt}
        </div>
        {entry.heading && entry.kind !== 'heading' && (
          <div className="text-[10.5px] text-[var(--text-subtle)] truncate">
            {pick('em', 'in')}: {entry.heading}
          </div>
        )}
      </div>
      <span className="text-[11px] font-semibold text-[var(--accent-ink)] shrink-0 mt-0.5">
        {pick('Ir →', 'Go →')}
      </span>
    </button>
  );

  const tabBtn = (id: RigorousEvalTab, label: string, testId: string) => (
    <button
      key={id}
      type="button"
      data-testid={testId}
      onClick={() => setTab(id)}
      className="px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
      style={{
        backgroundColor: tab === id ? 'var(--accent-ink)' : 'transparent',
        color: tab === id ? '#FFFFFF' : 'var(--text-muted)',
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="relative z-40 shrink-0">
      <div aria-hidden="true" className="fixed inset-0 z-30" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="false"
        aria-label={pick('Avaliação Rigorosa', 'Rigorous Evaluation')}
        data-testid="rigorous-evaluation-drawer"
        className="absolute top-0 left-0 right-0 z-40 max-h-[calc(100vh-215px)] border-b shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Drawer Header */}
        <div
          className="px-3 py-2 border-b space-y-1.5 shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Compass className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-ink)' }} />
              <h2 className="text-[13px] font-semibold text-[var(--text-ink)] truncate">
                {pick('Avaliação Rigorosa', 'Rigorous Evaluation')}
              </h2>
              <span className="text-[10.5px] font-medium text-[var(--text-subtle)] shrink-0">
                · {getPresetLabel(evaluation.preset, uiLocale)}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={pick('Fechar avaliação', 'Close evaluation')}
              className="p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div
            className="grid grid-cols-4 rounded border overflow-hidden"
            style={{ borderColor: 'var(--border-hairline)' }}
            role="tablist"
          >
            {tabBtn('section', pick('Secção', 'Section'), 'eval-tab-section')}
            {tabBtn('global', pick('Geral', 'Overall'), 'eval-tab-global')}
            {tabBtn('map', pick('Mapa', 'Map'), 'eval-tab-map')}
            {tabBtn('calibration', pick('Afinação', 'Tune'), 'eval-tab-calibration')}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
          {tab === 'section' && focusedSection && (
            <>
              <div
                className="rounded-lg border p-3 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[14px] font-semibold text-[var(--text-ink)]">
                        {focusedSection.label}
                      </span>
                      <span
                        className="text-[10.5px] px-1.5 py-0.5 rounded border font-medium"
                        style={{
                          borderColor:
                            focusedSection.origin === 'explicit'
                              ? 'var(--ok-ink)'
                              : 'var(--border-hairline)',
                          color:
                            focusedSection.origin === 'explicit'
                              ? 'var(--ok-ink)'
                              : 'var(--text-subtle)',
                        }}
                      >
                        {originBadgeLabel(focusedSection.origin, pick)}
                      </span>
                    </div>
                    {focusedSection.heading && (
                      <div className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                        {focusedSection.heading}
                        {focusedSection.subsectionCount > 0 &&
                          ` (+${focusedSection.subsectionCount} ${pick('subsecção(ões)', 'subsec.')})`}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className="text-[22px] leading-none font-code font-bold tabular-nums"
                      style={{ color: scoreColor(focusedSection.score) }}
                    >
                      {focusedSection.score}%
                    </div>
                    <div className="text-[10.5px] text-[var(--text-subtle)] mt-0.5 tabular-nums">
                      {focusedSection.wordCount}/{focusedSection.minWords}{' '}
                      {pick('pal. corpo', 'body w')}
                    </div>
                  </div>
                </div>

                {/* Sub-score breakdown */}
                <div
                  className="grid grid-cols-2 gap-2 pt-1 border-t"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div>
                    <div className="text-[10.5px] text-[var(--text-subtle)]">
                      {pick('Texto e profundidade', 'Prose & depth')}
                    </div>
                    <div className="text-[13px] font-code font-semibold tabular-nums text-[var(--text-ink)]">
                      {focusedSection.proseScore}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] text-[var(--text-subtle)]">
                      {pick('Itens desta secção', 'Section items')}
                    </div>
                    <div className="text-[13px] font-code font-semibold tabular-nums text-[var(--text-ink)]">
                      {focusedSection.itemsScore !== null
                        ? `${focusedSection.itemsScore}%`
                        : pick('N/A', 'N/A')}
                    </div>
                  </div>
                </div>

                {focusedSection.gates.length > 0 && (
                  <div
                    className="rounded border p-2 space-y-1 text-[11.5px]"
                    style={{
                      borderColor: 'var(--warn-ink)',
                      backgroundColor: 'var(--bg-canvas)',
                      color: 'var(--warn-ink)',
                    }}
                  >
                    <div className="font-semibold flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      {pick('Travões de rigor ativos', 'Active rigor caps')}
                    </div>
                    {focusedSection.gates.map((g) => (
                      <div key={g.id} className="text-[var(--text-ink)]">
                        • {g.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section prose criteria */}
              <div className="space-y-1.5">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                  {pick('Critérios da secção', 'Section criteria')}
                </h3>
                <div className="space-y-1.5">
                  {focusedSection.criteria.map((c) => (
                    <div
                      key={c.id}
                      className="rounded border px-2.5 py-2 flex items-start gap-2 text-[12px]"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: 'var(--bg-canvas)',
                      }}
                    >
                      {c.passed ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: 'var(--ok-ink)' }}
                        />
                      ) : (
                        <Circle
                          className="w-3.5 h-3.5 shrink-0 mt-0.5"
                          style={{ color: 'var(--warn-ink)' }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-ink)]">{c.label}</div>
                        <div className="text-[11.5px] text-[var(--text-muted)]">{c.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Layer 1 items for this section */}
              {focusedSection.items.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                    {pick('Analisadores independentes desta secção', 'Independent item analyzers')}
                  </h3>
                  <div className="space-y-1.5">
                    {focusedSection.items.map((item) => (
                      <ItemCard
                        key={item.role}
                        item={item}
                        onJumpToParagraph={onJumpToParagraph}
                        onJumpToTaggedRole={onJumpToTaggedRole}
                      />
                    ))}
                  </div>
                </div>
              )}

              {selectedSectionRole && (
                <button
                  type="button"
                  onClick={() => setSelectedSectionRole(null)}
                  className="text-[12px] font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  {pick('← Voltar à secção do cursor', '← Back to cursor section')}
                </button>
              )}
            </>
          )}

          {tab === 'global' && (
            <>
              {/* Global Summary Cards: Manuscript vs Planning */}
              <div className="grid grid-cols-2 gap-2">
                <div
                  className="rounded-lg border p-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="text-[11px] font-medium text-[var(--text-subtle)]">
                    {pick('Manuscrito Real', 'Real Manuscript')}
                  </div>
                  <div
                    data-testid="global-manuscript-score"
                    className="text-[24px] leading-tight font-code font-bold tabular-nums mt-0.5"
                    style={{ color: scoreColor(evaluation.manuscriptScore) }}
                  >
                    {evaluation.manuscriptScore}%
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {evaluation.statusLabel}
                  </div>
                </div>

                <div
                  className="rounded-lg border p-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="text-[11px] font-medium text-[var(--text-subtle)]">
                    {pick('Planeamento (Bússola)', 'Planning (Compass)')}
                  </div>
                  <div
                    className="text-[24px] leading-tight font-code font-bold tabular-nums mt-0.5"
                    style={{ color: scoreColor(evaluation.planningScore) }}
                  >
                    {evaluation.planningScore}%
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {evaluation.totalBodyWords}/{evaluation.targetMinTotalWords}{' '}
                    {pick('pal. corpo', 'body w')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[var(--text-subtle)] flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  {evaluation.taggedSectionsCount}{' '}
                  {evaluation.taggedSectionsCount === 1
                    ? pick('secção confirmada', 'confirmed section')
                    : pick('secções confirmadas', 'confirmed sections')}
                </span>
                <span>•</span>
                <span>
                  {evaluation.taggedItemsCount}{' '}
                  {evaluation.taggedItemsCount === 1
                    ? pick('item marcado no texto', 'tagged item')
                    : pick('itens marcados no texto', 'tagged items')}
                </span>
                <span>•</span>
                <span>
                  {pick('Títulos não contam como corpo', 'Headings excluded from body')}
                </span>
              </div>

              {evaluation.globalGates.length > 0 && (
                <div
                  className="rounded border p-2.5 space-y-1 text-[11.5px]"
                  style={{
                    borderColor: 'var(--warn-ink)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div
                    className="font-semibold flex items-center gap-1.5"
                    style={{ color: 'var(--warn-ink)' }}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {pick(
                      'Porque a nota global foi limitada',
                      'Why the overall score was capped'
                    )}
                  </div>
                  {evaluation.globalGates.map((g) => (
                    <div key={g.id} className="text-[var(--text-ink)]">
                      • {g.reason}
                    </div>
                  ))}
                </div>
              )}

              {/* Sections roll-up */}
              <div className="space-y-1.5">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                  {pick('Secções avaliadas (em falta = 0%)', 'Evaluated sections (missing = 0%)')}
                </h3>
                <div className="space-y-1">
                  {evaluation.sections.map((sec) => (
                    <button
                      key={sec.role}
                      type="button"
                      onClick={() => {
                        setSelectedSectionRole(sec.role);
                        setTab('section');
                      }}
                      className="w-full rounded border px-2.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
                      style={{
                        borderColor: sec.presentInDoc
                          ? 'var(--border-hairline)'
                          : 'var(--border-strong)',
                        backgroundColor: 'var(--bg-canvas)',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[12.5px] font-medium text-[var(--text-ink)] truncate">
                            {sec.label}
                          </span>
                          <span className="text-[10.5px] text-[var(--text-subtle)] shrink-0">
                            {originBadgeLabel(sec.origin, pick)}
                            {!sec.required ? ` · ${pick('Opcional', 'Optional')}` : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {sec.wordCount}/{sec.minWords} {pick('pal. corpo', 'body w')}
                          {sec.minCitations > 0
                            ? ` · ${sec.citationCount}/${sec.minCitations} cit.`
                            : ''}
                          {sec.gates.length > 0 ? ` · ${pick('teto ativo', 'capped')}` : ''}
                        </div>
                      </div>
                      <span
                        className="text-[13px] font-code font-bold tabular-nums shrink-0"
                        style={{ color: scoreColor(sec.score) }}
                      >
                        {sec.score}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cross-section coherence */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)] inline-flex items-center gap-1">
                    <Link2 className="w-3 h-3" />
                    {pick('Coerência transversal', 'Cross-section coherence')}
                  </h3>
                  <span className="text-[12px] font-code font-semibold tabular-nums text-[var(--text-ink)]">
                    {evaluation.coherenceScore}%
                  </span>
                </div>
                <div className="space-y-1">
                  {evaluation.coherenceLinks.map((lnk) => (
                    <div
                      key={lnk.id}
                      className="rounded border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11.5px]"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: 'var(--bg-canvas)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-ink)]">{lnk.label}</div>
                        <div className="text-[var(--text-muted)]">{lnk.detail}</div>
                      </div>
                      <span
                        className="font-code font-semibold tabular-nums shrink-0"
                        style={{ color: scoreColor(lnk.score) }}
                      >
                        {lnk.score}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'map' && (
            <div className="space-y-3" data-testid="eval-map-tab-body">
              <div
                className="rounded-lg border p-2.5 text-[11.5px] text-[var(--text-muted)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {pick(
                  'Onde está cada peça marcada no teu texto. Clica num bloco para saltar diretamente para ele ou usa o botão direito no editor para etiquetar.',
                  'Every explicitly tagged piece in your manuscript. Click any entry to jump straight to it, or right-click in the editor to tag.'
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                  {pick('Secções confirmadas', 'Confirmed sections')} ({sectionTaggedEntries.length})
                </h3>
                {sectionTaggedEntries.length > 0 ? (
                  <div className="space-y-1">{sectionTaggedEntries.map(renderTaggedRow)}</div>
                ) : (
                  <div className="text-[12px] text-[var(--text-subtle)] px-1">
                    {pick(
                      'Nenhum título foi confirmado manualmente ainda (o avaliador está a usar deteção automática).',
                      'No headings manually confirmed yet (auto-detection is active).'
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                  {pick('Partes e itens marcados', 'Tagged items & blocks')} ({itemTaggedEntries.length})
                </h3>
                {itemTaggedEntries.length > 0 ? (
                  <div className="space-y-1">{itemTaggedEntries.map(renderTaggedRow)}</div>
                ) : (
                  <div className="text-[12px] text-[var(--text-subtle)] px-1">
                    {pick(
                      'Nenhum parágrafo ou item de lista etiquetado ainda.',
                      'No paragraphs or list items tagged yet.'
                    )}
                  </div>
                )}
              </div>

              {evaluation.missingRequiredSections.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--warn-ink)]">
                    {pick('Secções obrigatórias em falta', 'Missing required sections')} (
                    {evaluation.missingRequiredSections.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {evaluation.missingRequiredSections.map((role) => (
                      <span
                        key={role}
                        className="px-2 py-0.5 rounded border text-[11px] font-medium"
                        style={{
                          borderColor: 'var(--warn-ink)',
                          color: 'var(--warn-ink)',
                          backgroundColor: 'var(--bg-canvas)',
                        }}
                      >
                        {getSemanticRoleLabel(role, uiLocale)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'calibration' && calibration && onChangeCalibration && (
            <div className="space-y-3" data-testid="eval-calibration-tab-body">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-ink)]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  {pick('Nível de exigência da avaliação', 'Evaluation strictness preset')}
                </div>
                {onResetCalibration && (
                  <button
                    type="button"
                    data-testid="reset-calibration-btn"
                    onClick={onResetCalibration}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {pick('Repor padrões', 'Reset defaults')}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['guiado', 'padrao', 'rigoroso'] as const).map((presetId: Exclude<RigorPresetId, 'personalizado'>) => {
                  const active = calibration.preset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      data-testid={`preset-btn-${presetId}`}
                      onClick={() => onChangeCalibration(applyRigorPreset(presetId))}
                      className="rounded border px-2 py-2 text-center cursor-pointer transition-colors"
                      style={{
                        borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        color: active ? 'var(--accent-ink)' : 'var(--text-ink)',
                      }}
                    >
                      <div className="text-[12px] font-semibold">
                        {getPresetLabel(presetId, uiLocale)}
                      </div>
                      <div className="text-[10px] text-[var(--text-subtle)] mt-0.5">
                        {presetId === 'guiado'
                          ? '0.7×'
                          : presetId === 'padrao'
                          ? '1.0×'
                          : '1.25×'}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Global min words override */}
              <div
                className="rounded border p-2.5 flex items-center justify-between gap-2"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-medium text-[var(--text-ink)]">
                    {pick('Meta global de palavras (corpo)', 'Global body word target')}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-subtle)]">
                    {pick('Deixa vazio para usar o perfil do curso/modo', 'Leave blank to follow mode default')}
                  </div>
                </div>
                <input
                  type="number"
                  min={100}
                  step={50}
                  value={calibration.globalMinWordsOverride ?? ''}
                  placeholder={String(evaluation.targetMinTotalWords)}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onChangeCalibration((prev) => ({
                      ...prev,
                      preset: 'personalizado',
                      globalMinWordsOverride: raw ? Math.max(100, Number(raw) || 100) : null,
                    }));
                  }}
                  className="w-20 rounded border px-1.5 py-1 text-[12px] font-code text-right"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-ink)',
                  }}
                />
              </div>

              {/* Gate toggles */}
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                  {pick('Travões de rigor (tetos máximos)', 'Rigor caps (hard ceilings)')}
                </h3>
                <div
                  className="rounded border divide-y"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: 'var(--bg-canvas)',
                  }}
                >
                  {(
                    [
                      ['volumeCap', pick('Teto por extensão global curta', 'Cap on low total word count')],
                      ['missingSectionsCap', pick('Teto por secções obrigatórias em falta', 'Cap on missing required sections')],
                      ['citationsCap', pick('Teto por falta de referências guardadas', 'Cap when no references saved')],
                      ['sectionCaps', pick('Tetos individuais por secção', 'Individual section rigor caps')],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 text-[12px] cursor-pointer"
                    >
                      <span className="text-[var(--text-ink)]">{label}</span>
                      <input
                        type="checkbox"
                        checked={calibration.gates[key]}
                        onChange={(e) =>
                          onChangeCalibration((prev) => ({
                            ...prev,
                            preset: 'personalizado',
                            gates: {
                              ...prev.gates,
                              [key]: e.target.checked,
                            },
                          }))
                        }
                        className="cursor-pointer accent-[var(--accent-ink)]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Per-section overrides */}
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                  {pick('Afinação por secção', 'Per-section tuning')}
                </h3>
                <div className="space-y-1.5">
                  {evaluation.sections.map((sec) => (
                    <div
                      key={sec.role}
                      className="rounded border p-2 space-y-1.5"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: 'var(--bg-canvas)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[var(--text-ink)] truncate">
                          {sec.label}
                        </span>
                        <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={sec.required}
                            onChange={(e) =>
                              updateSectionOverride(sec.role, { required: e.target.checked })
                            }
                            className="cursor-pointer accent-[var(--accent-ink)]"
                          />
                          {pick('Obrigatória', 'Required')}
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                        <label className="space-y-0.5">
                          <span className="text-[var(--text-subtle)]">{pick('Peso', 'Weight')}</span>
                          <input
                            type="number"
                            min={0.5}
                            max={5}
                            step={0.5}
                            value={sec.weight}
                            onChange={(e) =>
                              updateSectionOverride(sec.role, {
                                weight: Math.max(0.1, Number(e.target.value) || 0.5),
                              })
                            }
                            className="w-full rounded border px-1.5 py-0.5 font-code text-[11.5px]"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-ink)',
                            }}
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[var(--text-subtle)]">{pick('Mín. pal.', 'Min w')}</span>
                          <input
                            type="number"
                            min={10}
                            step={20}
                            value={sec.minWords}
                            onChange={(e) =>
                              updateSectionOverride(sec.role, {
                                minWords: Math.max(10, Number(e.target.value) || 10),
                              })
                            }
                            className="w-full rounded border px-1.5 py-0.5 font-code text-[11.5px]"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-ink)',
                            }}
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[var(--text-subtle)]">{pick('Mín. cit.', 'Min cit')}</span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={sec.minCitations}
                            onChange={(e) =>
                              updateSectionOverride(sec.role, {
                                minCitations: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded border px-1.5 py-0.5 font-code text-[11.5px]"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-ink)',
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
