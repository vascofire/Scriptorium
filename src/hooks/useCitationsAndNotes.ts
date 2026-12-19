import { useCallback } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { ProseMirrorController } from '../components/ProseMirrorEditor';
import type { CitationStyleId, CslReference, ReadingNoteCard } from '../types/editor';
import {
  deduplicateIncomingReferences,
  extractCitedKeysFromHtml,
  mergeLibraryDuplicates,
} from '../utils/citations';
import {
  linkNotesBidirectionally,
  removeNoteAndCleanLinks,
  unlinkNotesBidirectionally,
} from '../utils/zettelkasten';

interface UseCitationsAndNotesParams {
  docHtml: string;
  citationStyle: CitationStyleId;
  citations: CslReference[];
  setCitations: Dispatch<SetStateAction<CslReference[]>>;
  setReadingNotes: Dispatch<SetStateAction<ReadingNoteCard[]>>;
  pmRef: RefObject<ProseMirrorController | null>;
  pendingCitationMention: {
    query?: string;
    replaceRange?: { from: number; to: number };
  } | null;
  setPendingCitationMention: Dispatch<
    SetStateAction<{
      query?: string;
      replaceRange?: { from: number; to: number };
    } | null>
  >;
  setEditingCitationId: Dispatch<SetStateAction<string | null>>;
  setCitationModalOpen: Dispatch<SetStateAction<boolean>>;
  showToast: (msg: string) => void;
  pickUi: (pt: string, en: string) => string;
}

export function useCitationsAndNotes({
  docHtml,
  citationStyle,
  citations,
  setCitations,
  setReadingNotes,
  pmRef,
  pendingCitationMention,
  setPendingCitationMention,
  setEditingCitationId,
  setCitationModalOpen,
  showToast,
  pickUi,
}: UseCitationsAndNotesParams) {
  const handleInsertCitation = useCallback(
    ({
      ref: cslRef,
      mode,
      locator,
    }: {
      ref: CslReference;
      mode: 'parenthetical' | 'narrative';
      locator?: string;
    }) => {
      const cited = extractCitedKeysFromHtml(docHtml);
      const uniqueOrder = Array.from(new Set(cited));
      const idx = uniqueOrder.indexOf(cslRef.citeKey);
      const numericIndex = idx === -1 ? uniqueOrder.length + 1 : idx + 1;
      pmRef.current?.insertCitation({
        ref: cslRef,
        style: citationStyle,
        mode,
        locator,
        numericIndex,
        replaceRange: pendingCitationMention?.replaceRange ?? null,
      });
      setPendingCitationMention(null);
      showToast(pickUi(`Citação @${cslRef.citeKey} inserida`, `Citation @${cslRef.citeKey} inserted`));
    },
    [citationStyle, docHtml, pendingCitationMention, pickUi, pmRef, setPendingCitationMention, showToast]
  );

  const handleAddReferences = useCallback(
    (newRefs: CslReference[]) => {
      setCitations((prev) => {
        const res = deduplicateIncomingReferences(newRefs, prev);
        if (res.added.length === 0 && res.updatedExisting.length === 0) return prev;
        const updatedMap = new Map(res.updatedExisting.map((r) => [r.id, r]));
        const nextPrev = prev.map((c) => updatedMap.get(c.id) || c);
        return [...res.added, ...nextPrev];
      });
    },
    [setCitations]
  );

  const handleDeduplicateCitations = useCallback(() => {
    const result = mergeLibraryDuplicates(citations, docHtml);
    if (result.mergedCount === 0) {
      showToast(
        pickUi(
          'Nenhuma referência duplicada encontrada na biblioteca.',
          'No duplicate references found in library.'
        )
      );
      return;
    }
    setCitations(result.library);
    if (result.keyRenames.length > 0) {
      for (const { from, to } of result.keyRenames) {
        pmRef.current?.renameCitationKey(from, to);
      }
      setReadingNotes((notes) =>
        notes.map((n) => {
          const hit = result.keyRenames.find((r) => r.from === n.citeKey);
          return hit ? { ...n, citeKey: hit.to } : n;
        })
      );
    }
    showToast(
      pickUi(
        `${result.mergedCount} referência(s) duplicada(s) consolidada(s) na biblioteca`,
        `${result.mergedCount} duplicate reference(s) consolidated in library`
      )
    );
  }, [citations, docHtml, pickUi, pmRef, setCitations, setReadingNotes, showToast]);

  const handleUpdateCitation = useCallback(
    (updatedRef: CslReference) => {
      let previousKey: string | null = null;
      setCitations((prev) =>
        prev.map((c) => {
          if (c.id === updatedRef.id) {
            previousKey = c.citeKey;
            return updatedRef;
          }
          return c;
        })
      );
      if (previousKey && previousKey !== updatedRef.citeKey) {
        const oldKey = previousKey;
        pmRef.current?.renameCitationKey(oldKey, updatedRef.citeKey);
        setReadingNotes((notes) =>
          notes.map((n) => (n.citeKey === oldKey ? { ...n, citeKey: updatedRef.citeKey } : n))
        );
      }
      showToast(
        pickUi(
          `Referência @${updatedRef.citeKey} atualizada`,
          `Reference @${updatedRef.citeKey} updated`
        )
      );
    },
    [pickUi, pmRef, setCitations, setReadingNotes, showToast]
  );

  const handleDeleteCitation = useCallback(
    (id: string) => {
      setCitations((prev) => prev.filter((c) => c.id !== id));
      showToast(pickUi('Referência bibliográfica eliminada', 'Reference deleted'));
    },
    [pickUi, setCitations, showToast]
  );

  const handleEditCitationFromPanel = useCallback(
    (ref: CslReference) => {
      setEditingCitationId(ref.id);
      setCitationModalOpen(true);
    },
    [setCitationModalOpen, setEditingCitationId]
  );

  const handleAddReadingNote = useCallback(
    (note: ReadingNoteCard) => {
      setReadingNotes((prev) => {
        let next = [note, ...prev];
        for (const targetId of note.linkedNoteIds ?? []) {
          next = linkNotesBidirectionally(next, note.id, targetId);
        }
        return next;
      });
      showToast(pickUi('Ficha Zettelkasten guardada', 'Zettelkasten note saved'));
    },
    [pickUi, setReadingNotes, showToast]
  );

  const handleUpdateReadingNote = useCallback(
    (updated: ReadingNoteCard) => {
      setReadingNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      showToast(pickUi('Ficha Zettelkasten atualizada', 'Zettelkasten note updated'));
    },
    [pickUi, setReadingNotes, showToast]
  );

  const handleLinkReadingNotes = useCallback(
    (sourceId: string, targetId: string) => {
      setReadingNotes((prev) => linkNotesBidirectionally(prev, sourceId, targetId));
      showToast(
        pickUi('Ligação bidirecional criada entre fichas', 'Bidirectional link created between notes')
      );
    },
    [pickUi, setReadingNotes, showToast]
  );

  const handleUnlinkReadingNotes = useCallback(
    (sourceId: string, targetId: string) => {
      setReadingNotes((prev) => unlinkNotesBidirectionally(prev, sourceId, targetId));
      showToast(pickUi('Ligação entre fichas removida', 'Link between notes removed'));
    },
    [pickUi, setReadingNotes, showToast]
  );

  const handleDeleteReadingNote = useCallback(
    (id: string) => {
      setReadingNotes((prev) => removeNoteAndCleanLinks(prev, id));
    },
    [setReadingNotes]
  );

  return {
    handleInsertCitation,
    handleAddReferences,
    handleDeduplicateCitations,
    handleUpdateCitation,
    handleDeleteCitation,
    handleEditCitationFromPanel,
    handleAddReadingNote,
    handleUpdateReadingNote,
    handleLinkReadingNotes,
    handleUnlinkReadingNotes,
    handleDeleteReadingNote,
  };
}
