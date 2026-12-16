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
