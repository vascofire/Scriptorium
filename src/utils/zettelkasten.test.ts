import test from 'node:test';
import assert from 'node:assert/strict';
import type { CslReference, ReadingNoteCard } from '../types/editor';
import {
  buildZettelSynthesisHtml,
  collectZettelTags,
  filterReadingNotes,
  generateNextZettelCode,
  getConnectedNotes,
  linkNotesBidirectionally,
  normalizeZettelTags,
  removeNoteAndCleanLinks,
  unlinkNotesBidirectionally,
} from './zettelkasten';

const sampleNotes = (): ReadingNoteCard[] => [
  {
    id: 'n1',
    citeKey: 'ascher2010',
    kind: 'parafrase',
    zettelCode: 'Z1',
    title: 'Metrópole e velocidade',
    page: '45',
    quoteText: 'A cidade contemporânea exige redes de mobilidade multimodais.',
    comment: 'Base para o argumento inicial.',
    tags: ['mobilidade', 'urbano'],
    linkedNoteIds: [],
    createdAt: 1000,
  },
  {
    id: 'n2',
    citeKey: 'gehl2013',
    kind: 'citacao-direta',
    zettelCode: 'Z2',
    title: 'Espaço público ativo',
    page: '21',
    quoteText: 'A cidade viva exige prioridade efetiva para os deslocamentos ativos.',
    comment: 'Complementa Ascher na dimensão humana.',
    tags: ['urbano', 'espaço público'],
    linkedNoteIds: [],
    createdAt: 2000,
  },
  {
    id: 'n3',
    citeKey: 'harvey2022',
    kind: 'resumo',
    zettelCode: 'Z3',
    title: 'Assimetria centro-periferia',
    quoteText: 'Desigualdade de acesso ao transporte coletivo aprofunda a segregação.',
    comment: '',
    tags: ['desigualdade'],
    linkedNoteIds: [],
    createdAt: 3000,
  },
];

test('normalizeZettelTags deduplicates case-insensitively and strips leading #', () => {
  assert.deepEqual(
    normalizeZettelTags('#Mobilidade, urbano; #mobilidade ,  Coesão '),
    ['Mobilidade', 'urbano', 'Coesão']
  );
});

test('generateNextZettelCode generates sequential root and Folgezettel branch IDs', () => {
  const notes = sampleNotes();
  assert.equal(generateNextZettelCode(notes), 'Z4');
  assert.equal(generateNextZettelCode(notes, 'n1'), 'Z1a');

  const withBranch: ReadingNoteCard[] = [
    ...notes,
    { ...notes[0], id: 'n1a', zettelCode: 'Z1a' },
  ];
  assert.equal(generateNextZettelCode(withBranch, 'n1'), 'Z1b');
  assert.equal(generateNextZettelCode(withBranch, 'n1a'), 'Z1a1');
});

test('linkNotesBidirectionally & unlinkNotesBidirectionally maintain symmetric links and ignore self-links', () => {
  const initial = sampleNotes();
  // Self-link is ignored
  const selfAttempt = linkNotesBidirectionally(initial, 'n1', 'n1');
  assert.deepEqual(selfAttempt[0].linkedNoteIds, []);

  // Bidirectional link n1 <-> n2
  const linked = linkNotesBidirectionally(initial, 'n1', 'n2');
  assert.deepEqual(linked.find((n) => n.id === 'n1')?.linkedNoteIds, ['n2']);
  assert.deepEqual(linked.find((n) => n.id === 'n2')?.linkedNoteIds, ['n1']);

  // Idempotent on repeat
  const linkedAgain = linkNotesBidirectionally(linked, 'n1', 'n2');
  assert.deepEqual(linkedAgain.find((n) => n.id === 'n2')?.linkedNoteIds, ['n1']);

  // Connected lookup works cleanly
  const n1Connected = getConnectedNotes(linkedAgain, 'n1');
  assert.deepEqual(
    n1Connected.map((n) => n.id),
    ['n2']
  );

  // Unlink removes both directions
  const unlinked = unlinkNotesBidirectionally(linkedAgain, 'n1', 'n2');
  assert.deepEqual(unlinked.find((n) => n.id === 'n1')?.linkedNoteIds, []);
  assert.deepEqual(unlinked.find((n) => n.id === 'n2')?.linkedNoteIds, []);
});

test('getConnectedNotes recovers legacy one-way backlinks and removeNoteAndCleanLinks avoids dangling IDs', () => {
  const oneWayNotes = sampleNotes();
  oneWayNotes[2] = { ...oneWayNotes[2], linkedNoteIds: ['n1'] }; // n3 -> n1 only

  const connectedToN1 = getConnectedNotes(oneWayNotes, 'n1');
  assert.deepEqual(
    connectedToN1.map((n) => n.id),
    ['n3']
  );

  const biNotes = linkNotesBidirectionally(oneWayNotes, 'n1', 'n2');
  const afterDelete = removeNoteAndCleanLinks(biNotes, 'n1');
  assert.equal(afterDelete.some((n) => n.id === 'n1'), false);
  assert.deepEqual(afterDelete.find((n) => n.id === 'n2')?.linkedNoteIds, []);
  assert.deepEqual(afterDelete.find((n) => n.id === 'n3')?.linkedNoteIds, []);
});

test('filterReadingNotes and collectZettelTags support query, kind, and tag facets', () => {
  const notes = sampleNotes();
  const tags = collectZettelTags(notes);
  assert.equal(tags[0].tag, 'urbano');
  assert.equal(tags[0].count, 2);

  assert.deepEqual(
    filterReadingNotes(notes, { tag: 'mobilidade' }).map((n) => n.id),
    ['n1']
  );
  assert.deepEqual(
    filterReadingNotes(notes, { kind: 'resumo' }).map((n) => n.id),
    ['n3']
  );
  assert.deepEqual(
    filterReadingNotes(notes, { query: 'z2' }).map((n) => n.id),
    ['n2']
  );
});

test('buildZettelSynthesisHtml emits citation node and optional synthesis paragraph with connected notes', () => {
  const notes = linkNotesBidirectionally(sampleNotes(), 'n1', 'n2');
  const n1 = notes[0];
  const connected = getConnectedNotes(notes, 'n1');
  const ref: CslReference = {
    id: 'ref-1',
    citeKey: 'ascher2010',
    type: 'book',
    authors: [{ family: 'Ascher', given: 'François' }],
    issuedYear: '2010',
    title: 'Os Novos Princípios do Urbanismo',
    addedAt: 1000,
  };

  const html = buildZettelSynthesisHtml({
    note: n1,
    connectedNotes: connected,
    citationRef: ref,
    style: 'apa-7',
    includeConnectedSynthesis: true,
  });

  assert.match(html, /data-type="citation"/);
  assert.match(html, /data-cite-key="ascher2010"/);
  assert.match(html, /data-locator="p\. 45"/);
  assert.match(html, /Articulação entre fichas:/);
  assert.match(html, /Espaço público ativo \(@gehl2013\)/);
});
