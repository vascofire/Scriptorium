import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Link2,
  Maximize2,
  Minimize2,
  Network,
  Navigation,
  Plus,
} from 'lucide-react';
import type { ReadingNoteCard, ReadingNoteKind } from '../../types/editor';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { buildZettelGraphLayout, getConnectedNotes } from '../../utils/zettelkasten';

interface ZettelGraphCardProps {
  notes: ReadingNoteCard[];
  matchedNoteIds?: Set<string>;
  hasActiveFilter?: boolean;
  onFocusNote: (noteId: string) => void;
  onLinkNotes?: (sourceId: string, targetId: string) => void;
  onInsertSynthesis?: (note: ReadingNoteCard, includeConnected: boolean) => void;
}

const KIND_COLOR: Record<ReadingNoteKind, string> = {
  parafrase: '#2563EB',
  'citacao-direta': '#0F766E',
  comentario: '#D97706',
  resumo: '#7C3AED',
};

export const ZettelGraphCard: React.FC<ZettelGraphCardProps> = ({
  notes,
  matchedNoteIds,
  hasActiveFilter = false,
  onFocusNote,
  onLinkNotes,
  onInsertSynthesis,
}) => {
  const { pick } = useUiLocale();
  const [isOpen, setIsOpen] = useState(false);
  const [isTall, setIsTall] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [quickLinkTargetId, setQuickLinkTargetId] = useState('');

  const graphHeight = isTall ? 320 : 210;
  const layout = useMemo(
    () =>
      buildZettelGraphLayout(notes, {
        width: 340,
        height: graphHeight,
        padding: 30,
        matchedIds: hasActiveFilter ? matchedNoteIds : undefined,
      }),
    [notes, graphHeight, hasActiveFilter, matchedNoteIds]
  );

  if (notes.length === 0) return null;

  const activeId = hoveredId || selectedId;
  const selectedNote = selectedId ? notes.find((n) => n.id === selectedId) || null : null;
  const selectedConnected = selectedNote ? getConnectedNotes(notes, selectedNote.id) : [];
  const selectedConnectedIds = new Set(selectedConnected.map((c) => c.id));
  const linkCandidates = selectedNote
    ? notes.filter((n) => n.id !== selectedNote.id && !selectedConnectedIds.has(n.id))
    : [];

  const neighborIds = new Set<string>();
  if (activeId) {
    neighborIds.add(activeId);
    for (const edge of layout.edges) {
      if (edge.sourceId === activeId) neighborIds.add(edge.targetId);
      if (edge.targetId === activeId) neighborIds.add(edge.sourceId);
    }
  }

  const kindLabel = (kind: ReadingNoteKind): string => {
    switch (kind) {
      case 'parafrase':
        return pick('Paráfrase', 'Paraphrase');
      case 'citacao-direta':
        return pick('Citação direta', 'Direct quote');
      case 'comentario':
        return pick('Comentário', 'Commentary');
      case 'resumo':
        return pick('Resumo', 'Summary');
    }
  };

  return (
    <div
      className="rounded-lg border overflow-hidden"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="px-2.5 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-ink)] cursor-pointer min-w-0"
        >
          <Network className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isOpen
              ? pick('Grafo Visual Zettelkasten', 'Zettelkasten Visual Graph')
              : pick('Ver Grafo Visual', 'View Visual Graph')}
          </span>
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0 text-[10px] text-[var(--text-subtle)]">
          <span>
            {layout.connectedComponents}{' '}
            {layout.connectedComponents === 1 ? pick('grupo', 'cluster') : pick('grupos', 'clusters')}
          </span>
          <span>·</span>
          <span>
            {layout.isolatedCount}{' '}
            {layout.isolatedCount === 1 ? pick('isolada', 'isolated') : pick('isoladas', 'isolated')}
          </span>
          {isOpen && (
            <button
              type="button"
              onClick={() => setIsTall((v) => !v)}
              title={isTall ? pick('Reduzir altura do grafo', 'Compact graph height') : pick('Ampliar altura do grafo', 'Expand graph height')}
              aria-label={isTall ? pick('Reduzir altura do grafo', 'Compact graph height') : pick('Ampliar altura do grafo', 'Expand graph height')}
              className="p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
            >
              {isTall ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          className="border-t p-2 space-y-2"
          style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-paper)' }}
        >
          <div
            className="rounded border overflow-hidden"
            style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}
          >
            <svg
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              role="img"
              aria-label={pick(
                `Grafo Zettelkasten com ${layout.nodes.length} fichas e ${layout.edges.length} ligações`,
                `Zettelkasten graph with ${layout.nodes.length} notes and ${layout.edges.length} links`
              )}
              className="w-full h-auto block select-none"
            >
              {/* Edges */}
              {layout.edges.map((edge) => {
                const isIncident =
                  Boolean(activeId) &&
                  (edge.sourceId === activeId || edge.targetId === activeId);
                const dimmed = Boolean(activeId) && !isIncident;
                return (
                  <line
                    key={edge.id}
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke={isIncident ? 'var(--accent-ink)' : 'var(--border-strong)'}
                    strokeWidth={isIncident ? 2.4 : 1.4}
                    strokeOpacity={dimmed ? 0.2 : isIncident ? 0.95 : 0.7}
                  />
                );
              })}

              {/* Nodes */}
              {layout.nodes.map((node) => {
                const isSelected = selectedId === node.id;
                const isHighlighted = !activeId || neighborIds.has(node.id);
                const fill = KIND_COLOR[node.kind] || '#2563EB';
                const opacity = !node.isMatch ? 0.25 : isHighlighted ? 1 : 0.35;

                return (
                  <g
                    key={node.id}
                    data-testid={`zettel-graph-node-${node.id}`}
                    transform={`translate(${node.x}, ${node.y})`}
                    opacity={opacity}
                    className="cursor-pointer focus:outline-none"
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    aria-label={`${node.label} (@${node.citeKey}) — ${node.sublabel}`}
                    onMouseEnter={() => setHoveredId(node.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => {
                      setSelectedId((prev) => (prev === node.id ? null : node.id));
                      setQuickLinkTargetId('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId((prev) => (prev === node.id ? null : node.id));
                        setQuickLinkTargetId('');
                      }
                    }}
                  >
                    <title>
                      {`${node.label} (@${node.citeKey}) · ${node.sublabel} · ${node.degree} ${
                        node.degree === 1 ? pick('ligação', 'link') : pick('ligações', 'links')
                      }`}
                    </title>
                    {isSelected && (
                      <circle
                        r={node.radius + 4}
                        fill="none"
                        stroke="var(--accent-ink)"
                        strokeWidth={2}
                        strokeDasharray="3 2"
                      />
                    )}
                    <circle
                      r={node.radius}
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth={isSelected ? 2.2 : 1.5}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={node.label.length > 4 ? 7.5 : 8.5}
                      fontWeight={700}
                      fill="#FFFFFF"
                    >
                      {node.label.length > 5 ? `${node.label.slice(0, 5)}` : node.label}
                    </text>
                    <text
                      y={node.radius + 14}
                      textAnchor="middle"
                      fontSize={7.8}
                      fill="var(--text-muted)"
                      stroke="var(--bg-surface)"
                      strokeWidth={2.5}
                      style={{ paintOrder: 'stroke' }}
                    >
                      {node.citeKey.length > 12 ? `${node.citeKey.slice(0, 11)}…` : node.citeKey}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Minimal Kind Legend */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-[var(--text-muted)] px-0.5">
            {(Object.keys(KIND_COLOR) as ReadingNoteKind[]).map((kind) => (
              <span key={kind} className="inline-flex items-center gap-1">
                <span
                  className="inline-block w-2 h-2 rounded-full"
                  style={{ backgroundColor: KIND_COLOR[kind] }}
                  aria-hidden="true"
                />
                <span>{kindLabel(kind)}</span>
              </span>
            ))}
          </div>

          {/* Selected Node Detail Bar */}
          {selectedNote ? (
            <div
              className="p-2 rounded border space-y-1.5 text-[11px]"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--accent-ink)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--text-ink)] truncate">
                    {selectedNote.zettelCode ? `${selectedNote.zettelCode} · ` : ''}
                    {selectedNote.title || selectedNote.quoteText.slice(0, 36)}
                  </div>
                  <div className="text-[10px] text-[var(--text-subtle)]">
                    @{selectedNote.citeKey} · {kindLabel(selectedNote.kind)} ·{' '}
                    {selectedConnected.length}{' '}
                    {selectedConnected.length === 1 ? pick('ligação', 'link') : pick('ligações', 'links')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onFocusNote(selectedNote.id)}
                  className="px-2 py-0.5 rounded border text-[10.5px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-[var(--accent-soft)]"
                  style={{ borderColor: 'var(--accent-ink)', color: 'var(--accent-ink)' }}
                >
                  <Navigation className="w-3 h-3" aria-hidden="true" />
                  <span>{pick('Ver ficha', 'Go to note')}</span>
                </button>
              </div>

              {onLinkNotes && linkCandidates.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <Link2 className="w-3 h-3 text-[var(--text-subtle)] shrink-0" aria-hidden="true" />
                  <select
                    aria-label={pick('Ligar nó selecionado a outra ficha', 'Link selected node to another note')}
                    value={quickLinkTargetId}
                    onChange={(e) => setQuickLinkTargetId(e.target.value)}
                    className="flex-1 min-w-0 px-1.5 py-0.5 rounded border text-[10.5px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    <option value="">
                      {pick('Ligar a outra ficha…', 'Link to another note…')}
                    </option>
                    {linkCandidates.map((cand) => (
                      <option key={cand.id} value={cand.id}>
                        {cand.zettelCode ? `${cand.zettelCode} · ` : ''}
                        {cand.title || cand.quoteText.slice(0, 28)} (@{cand.citeKey})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!quickLinkTargetId}
                    onClick={() => {
                      if (!quickLinkTargetId) return;
                      onLinkNotes(selectedNote.id, quickLinkTargetId);
                      setQuickLinkTargetId('');
                    }}
                    className="px-2 py-0.5 rounded border text-[10.5px] font-medium inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--accent-ink)',
                      borderColor: 'var(--accent-ink)',
                      color: '#FFFFFF',
                    }}
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>{pick('Ligar', 'Link')}</span>
                  </button>
                </div>
              )}

              {onInsertSynthesis && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onInsertSynthesis(selectedNote, selectedConnected.length > 0)}
                    className="text-[10.5px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                  >
                    {selectedConnected.length > 0
                      ? pick('Inserir síntese + ligações no texto', 'Insert synthesis + links into text')
                      : pick('Inserir ficha no texto', 'Insert note into text')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[10px] text-[var(--text-subtle)] text-center">
              {pick(
                'Clique num nó para destacar ligações, criar novas conexões ou abrir a ficha.',
                'Click a node to highlight links, create new connections, or jump to the note.'
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
