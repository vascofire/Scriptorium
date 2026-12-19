import type {
  CitationStyleId,
  CslReference,
  ReadingNoteCard,
  ReadingNoteKind,
} from '../types/editor';
import { formatInlineCitation, normalizeCitationLocator } from './citations';

export function normalizeZettelTags(raw: string | string[]): string[] {
  const parts = Array.isArray(raw) ? raw : raw.split(/[,;]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const cleaned = part.trim().replace(/^#+/, '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

export function generateNextZettelCode(
  existingNotes: ReadingNoteCard[],
  parentNoteId?: string
): string {
  const used = new Set(
    existingNotes
      .map((n) => (n.zettelCode || '').trim().toLowerCase())
      .filter(Boolean)
  );

  if (parentNoteId) {
    const parent = existingNotes.find((n) => n.id === parentNoteId);
    const base = (parent?.zettelCode || '').trim() || '1';
    const endsWithLetter = /[a-z]$/i.test(base);
    if (endsWithLetter) {
      let num = 1;
      while (used.has(`${base}${num}`.toLowerCase())) num += 1;
      return `${base}${num}`;
    }
    const alphabet = 'abcdefghijklmnopqrstuvwxyz';
    for (let i = 0; i < alphabet.length; i += 1) {
      const candidate = `${base}${alphabet[i]}`;
      if (!used.has(candidate.toLowerCase())) return candidate;
    }
    let idx = 1;
    while (used.has(`${base}.${idx}`.toLowerCase())) idx += 1;
    return `${base}.${idx}`;
  }

  let rootNum = 1;
  while (used.has(`z${rootNum}`) || used.has(String(rootNum))) {
    rootNum += 1;
  }
  return `Z${rootNum}`;
}

export function linkNotesBidirectionally(
  notes: ReadingNoteCard[],
  sourceId: string,
  targetId: string
): ReadingNoteCard[] {
  if (!sourceId || !targetId || sourceId === targetId) return notes;
  const hasSource = notes.some((n) => n.id === sourceId);
  const hasTarget = notes.some((n) => n.id === targetId);
  if (!hasSource || !hasTarget) return notes;

  return notes.map((note) => {
    if (note.id === sourceId) {
      const existing = note.linkedNoteIds ?? [];
      if (existing.includes(targetId)) return note;
      return { ...note, linkedNoteIds: [...existing, targetId], updatedAt: Date.now() };
    }
    if (note.id === targetId) {
      const existing = note.linkedNoteIds ?? [];
      if (existing.includes(sourceId)) return note;
      return { ...note, linkedNoteIds: [...existing, sourceId], updatedAt: Date.now() };
    }
    return note;
  });
}

export function unlinkNotesBidirectionally(
  notes: ReadingNoteCard[],
  sourceId: string,
  targetId: string
): ReadingNoteCard[] {
  if (!sourceId || !targetId || sourceId === targetId) return notes;
  return notes.map((note) => {
    if (note.id !== sourceId && note.id !== targetId) return note;
    const otherId = note.id === sourceId ? targetId : sourceId;
    const existing = note.linkedNoteIds ?? [];
    if (!existing.includes(otherId)) return note;
    return {
      ...note,
      linkedNoteIds: existing.filter((id) => id !== otherId),
      updatedAt: Date.now(),
    };
  });
}

export function removeNoteAndCleanLinks(
  notes: ReadingNoteCard[],
  noteId: string
): ReadingNoteCard[] {
  return notes
    .filter((n) => n.id !== noteId)
    .map((n) => {
      if (!n.linkedNoteIds?.includes(noteId)) return n;
      return {
        ...n,
        linkedNoteIds: n.linkedNoteIds.filter((id) => id !== noteId),
      };
    });
}

export function getConnectedNotes(
  notes: ReadingNoteCard[],
  noteId: string
): ReadingNoteCard[] {
  const self = notes.find((n) => n.id === noteId);
  if (!self) return [];
  const connectedIds = new Set<string>(self.linkedNoteIds ?? []);
  for (const candidate of notes) {
    if (candidate.id !== noteId && candidate.linkedNoteIds?.includes(noteId)) {
      connectedIds.add(candidate.id);
    }
  }
  connectedIds.delete(noteId);
  return notes.filter((n) => connectedIds.has(n.id));
}

export function collectZettelTags(
  notes: ReadingNoteCard[]
): Array<{ tag: string; count: number }> {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const note of notes) {
    for (const raw of note.tags ?? []) {
      const clean = raw.trim().replace(/^#+/, '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const prev = counts.get(key);
      if (prev) prev.count += 1;
      else counts.set(key, { tag: clean, count: 1 });
    }
  }
  return Array.from(counts.values()).sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag)
  );
}

export interface ReadingNoteFilter {
  query?: string;
  kind?: ReadingNoteKind | 'all';
  tag?: string;
  citeKey?: string;
}

export function filterReadingNotes(
  notes: ReadingNoteCard[],
  filter: ReadingNoteFilter
): ReadingNoteCard[] {
  const q = (filter.query || '').trim().toLowerCase();
  const tagFilter = (filter.tag || '').trim().replace(/^#+/, '').trim().toLowerCase();
  const kindFilter = filter.kind && filter.kind !== 'all' ? filter.kind : null;
  const keyFilter = (filter.citeKey || '').trim().toLowerCase();

  return notes.filter((note) => {
    if (kindFilter && note.kind !== kindFilter) return false;
    if (keyFilter && note.citeKey.toLowerCase() !== keyFilter) return false;
    if (tagFilter) {
      const hasTag = (note.tags ?? []).some(
        (t) => t.trim().replace(/^#+/, '').trim().toLowerCase() === tagFilter
      );
      if (!hasTag) return false;
    }
    if (q) {
      const haystack = [
        note.zettelCode || '',
        note.title || '',
        note.citeKey,
        note.quoteText,
        note.comment,
        ...(note.tags ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function escapeHtml(txt: string): string {
  return txt
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildZettelSynthesisHtml(params: {
  note: ReadingNoteCard;
  connectedNotes: ReadingNoteCard[];
  citationRef?: CslReference;
  style?: CitationStyleId;
  numericIndex?: number;
  includeConnectedSynthesis?: boolean;
}): string {
  const {
    note,
    connectedNotes,
    citationRef,
    style = 'apa-7',
    numericIndex = 1,
    includeConnectedSynthesis = false,
  } = params;

  const normalizedLoc = normalizeCitationLocator(note.page);
  const citeLabel = citationRef
    ? formatInlineCitation(citationRef, {
        style,
        mode: 'parenthetical',
        locator: normalizedLoc || undefined,
        numericIndex,
      })
    : normalizedLoc
    ? `(@${note.citeKey}, ${normalizedLoc})`
    : `(@${note.citeKey})`;

  const citeSpan = `<span data-type="citation" data-cite-key="${escapeHtml(note.citeKey)}" data-mode="parenthetical" data-locator="${escapeHtml(normalizedLoc)}">${escapeHtml(citeLabel)}</span>`;
  const quoteClean = escapeHtml(note.quoteText.trim());
  const commentClean = note.comment.trim() ? ` ${escapeHtml(note.comment.trim())}` : '';

  const wordCount = note.quoteText.trim().split(/\s+/).filter(Boolean).length;
  let baseHtml =
    note.kind === 'citacao-direta' && wordCount >= 40
      ? `<blockquote class="long-quote"><p>${quoteClean} ${citeSpan}</p></blockquote>`
      : `<p>${note.kind === 'citacao-direta' ? `"${quoteClean}"` : quoteClean} ${citeSpan}${commentClean}</p>`;

  if (includeConnectedSynthesis && connectedNotes.length > 0) {
    const synthesisFragments = connectedNotes
      .slice(0, 3)
      .map((cn) => {
        const refTxt = cn.title?.trim() || cn.quoteText.trim().slice(0, 80);
        return `${escapeHtml(refTxt)} (@${escapeHtml(cn.citeKey)})`;
      })
      .join('; ');
    baseHtml += `\n<p>${escapeHtml('Articulação entre fichas: ')}${synthesisFragments}.</p>`;
  }

  return baseHtml;
}

export interface ZettelGraphNode {
  id: string;
  label: string;
  sublabel: string;
  kind: ReadingNoteKind;
  citeKey: string;
  x: number;
  y: number;
  degree: number;
  radius: number;
  isIsolated: boolean;
  isMatch: boolean;
}

export interface ZettelGraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ZettelGraphLayout {
  width: number;
  height: number;
  nodes: ZettelGraphNode[];
  edges: ZettelGraphEdge[];
  isolatedCount: number;
  connectedComponents: number;
}

export interface BuildZettelGraphOptions {
  width?: number;
  height?: number;
  padding?: number;
  matchedIds?: Set<string>;
}

export function buildZettelGraphLayout(
  notes: ReadingNoteCard[],
  options: BuildZettelGraphOptions = {}
): ZettelGraphLayout {
  const width = options.width ?? 360;
  const height = options.height ?? 240;
  const padding = options.padding ?? 34;
  const matchedIds = options.matchedIds;

  if (notes.length === 0) {
    return {
      width,
      height,
      nodes: [],
      edges: [],
      isolatedCount: 0,
      connectedComponents: 0,
    };
  }

  const noteById = new Map(notes.map((n) => [n.id, n]));
  const adj = new Map<string, Set<string>>();
  for (const n of notes) adj.set(n.id, new Set());

  const edgePairs = new Map<string, [string, string]>();
  for (const note of notes) {
    for (const targetId of note.linkedNoteIds ?? []) {
      if (targetId === note.id || !noteById.has(targetId)) continue;
      const pairKey = [note.id, targetId].sort().join('::');
      if (!edgePairs.has(pairKey)) {
        edgePairs.set(pairKey, [note.id, targetId]);
      }
      adj.get(note.id)!.add(targetId);
      adj.get(targetId)!.add(note.id);
    }
  }

  // Count connected components via BFS
  const visited = new Set<string>();
  let connectedComponents = 0;
  for (const note of notes) {
    if (visited.has(note.id)) continue;
    connectedComponents += 1;
    const queue = [note.id];
    visited.add(note.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of adj.get(curr) || []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  }

  const cx = width / 2;
  const cy = height / 2;
  const rx = Math.max(24, cx - padding - 18);
  const ry = Math.max(24, cy - padding - 14);

  // Deterministic initial placement sorted by ID for stable layout across renders
  const ordered = [...notes].sort((a, b) => a.id.localeCompare(b.id));
  const pos = new Map<string, { x: number; y: number }>();

  if (ordered.length === 1) {
    pos.set(ordered[0].id, { x: cx, y: cy });
  } else if (ordered.length === 2) {
    pos.set(ordered[0].id, { x: cx - rx * 0.52, y: cy });
    pos.set(ordered[1].id, { x: cx + rx * 0.52, y: cy });
  } else {
    ordered.forEach((note, idx) => {
      const angle = (2 * Math.PI * idx) / ordered.length - Math.PI / 2;
      pos.set(note.id, {
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      });
    });

    // Lightweight deterministic spring-repulsion relaxation
    const area = (width - padding * 2) * (height - padding * 2);
    const idealDist = Math.sqrt(area / ordered.length) * 0.72;
    const iterations = 70;
    const minX = padding;
    const maxX = width - padding;
    const minY = padding;
    const maxY = height - padding;

    for (let iter = 0; iter < iterations; iter += 1) {
      const disp = new Map<string, { dx: number; dy: number }>();
      for (const n of ordered) disp.set(n.id, { dx: 0, dy: 0 });

      // Repulsive forces between all pairs
      for (let i = 0; i < ordered.length; i += 1) {
        const a = ordered[i];
        const pa = pos.get(a.id)!;
        for (let j = i + 1; j < ordered.length; j += 1) {
          const b = ordered[j];
          const pb = pos.get(b.id)!;
          let vx = pa.x - pb.x;
          let vy = pa.y - pb.y;
          let dist = Math.hypot(vx, vy);
          if (dist < 0.01) {
            vx = (i % 2 === 0 ? 1 : -1) * 0.5;
            vy = (j % 2 === 0 ? 1 : -1) * 0.5;
            dist = Math.hypot(vx, vy);
          }
          const force = (idealDist * idealDist) / dist;
          const fx = (vx / dist) * force * 0.14;
          const fy = (vy / dist) * force * 0.14;
          disp.get(a.id)!.dx += fx;
          disp.get(a.id)!.dy += fy;
          disp.get(b.id)!.dx -= fx;
          disp.get(b.id)!.dy -= fy;
        }
      }

      // Attractive forces along edges
      for (const [sourceId, targetId] of edgePairs.values()) {
        const pa = pos.get(sourceId)!;
        const pb = pos.get(targetId)!;
        const vx = pa.x - pb.x;
        const vy = pa.y - pb.y;
        const dist = Math.max(0.01, Math.hypot(vx, vy));
        const force = (dist * dist) / idealDist;
        const fx = (vx / dist) * force * 0.08;
        const fy = (vy / dist) * force * 0.08;
        disp.get(sourceId)!.dx -= fx;
        disp.get(sourceId)!.dy -= fy;
        disp.get(targetId)!.dx += fx;
        disp.get(targetId)!.dy += fy;
      }

      // Gentle gravity toward center to prevent isolated notes from hugging corners
      const temp = Math.max(1.2, 10 * (1 - iter / iterations));
      for (const n of ordered) {
        const p = pos.get(n.id)!;
        const d = disp.get(n.id)!;
        const deg = adj.get(n.id)!.size;
        const gravity = deg > 0 ? 0.04 : 0.02;
        d.dx += (cx - p.x) * gravity;
        d.dy += (cy - p.y) * gravity;

        const dLen = Math.hypot(d.dx, d.dy);
        if (dLen > 0.01) {
          const step = Math.min(dLen, temp);
          p.x = Math.min(maxX, Math.max(minX, p.x + (d.dx / dLen) * step));
          p.y = Math.min(maxY, Math.max(minY, p.y + (d.dy / dLen) * step));
        }
      }
    }
  }

  let isolatedCount = 0;
  const nodes: ZettelGraphNode[] = ordered.map((note) => {
    const p = pos.get(note.id)!;
    const degree = adj.get(note.id)!.size;
    const isIsolated = degree === 0;
    if (isIsolated) isolatedCount += 1;
    const label =
      (note.zettelCode || '').trim() ||
      note.citeKey.slice(0, 6).toUpperCase();
    const rawSub = (note.title || '').trim() || note.quoteText.trim();
    const sublabel = rawSub.length > 36 ? `${rawSub.slice(0, 35)}…` : rawSub;
    const radius = Math.min(20, 12 + degree * 2);

    return {
      id: note.id,
      label,
      sublabel,
      kind: note.kind,
      citeKey: note.citeKey,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      degree,
      radius,
      isIsolated,
      isMatch: matchedIds ? matchedIds.has(note.id) : true,
    };
  });

  const nodePosById = new Map(nodes.map((n) => [n.id, n]));
  const edges: ZettelGraphEdge[] = Array.from(edgePairs.entries()).map(([id, [sourceId, targetId]]) => {
    const a = nodePosById.get(sourceId)!;
    const b = nodePosById.get(targetId)!;
    return {
      id,
      sourceId,
      targetId,
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
    };
  });

  return {
    width,
    height,
    nodes,
    edges,
    isolatedCount,
    connectedComponents,
  };
}

