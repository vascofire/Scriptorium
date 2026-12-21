import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCitationOrderIndexMap,
  deduplicateIncomingReferences,
  detectAndParseBibContent,
  extractCitationMentionTrigger,
  filterCitationMentions,
  findDirectQuotesMissingPages,
  findDuplicateReference,
  findLibraryDuplicateGroups,
  formatCitationChipDisplay,
  formatInlineCitation,
  mapOrcidWorksToCsl,
  mergeLibraryDuplicates,
  normalizeCitationLocator,
  normalizeDoiForCompare,
  normalizeOrcidId,
  normalizeTitleForCompare,
  parseCslJson,
  parseZoteroSpecifier,
  validateCitations,
} from './citations';
import { INITIAL_SAMPLE_CITATIONS } from '../data/academicCatalog';

test('parseCslJson handles array and { items } wrapper with accurate work types and metadata', () => {
  const payload = {
    items: [
      {
        id: 'silva-2025',
        type: 'article-newspaper',
        title: 'Educação digital nas escolas',
        author: [{ family: 'Silva', given: 'Mariana' }],
        'container-title': 'Público',
        issued: { 'date-parts': [[2025, 11, 4]] },
        page: '12-13',
        URL: 'https://www.publico.pt/exemplo',
      },
      {
        type: 'book',
        title: 'Metodologia Científica',
        author: [{ literal: 'Universidade Aberta' }],
        issued: { raw: '2024' },
        publisher: 'Imprensa Académica',
        'publisher-place': 'Lisboa',
        ISBN: '978-972-0-00001-0',
      },
    ],
  };

  const refs = parseCslJson(payload);
  assert.equal(refs.length, 2);
  assert.equal(refs[0].type, 'article-newspaper');
  assert.equal(refs[0].issuedYear, '2025');
  assert.equal(refs[0].containerTitle, 'Público');
  assert.equal(refs[0].citeKey, 'silva-2025');
  assert.equal(refs[1].type, 'book');
  assert.equal(refs[1].authors[0]?.literal, 'Universidade Aberta');
  assert.equal(refs[1].isbn, '978-972-0-00001-0');
});

test('detectAndParseBibContent auto-detects CSL-JSON, RIS, and BibTeX formats', () => {
  const csl = detectAndParseBibContent(
    JSON.stringify([{ type: 'software', title: 'Scriptorium Engine', issued: { 'date-parts': [[2026]] } }])
  );
  assert.equal(csl.format, 'csljson');
  assert.equal(csl.refs.length, 1);
  assert.equal(csl.refs[0].type, 'software');

  const ris = detectAndParseBibContent(
    'TY  - NEWS\nTI  - Crónica Urbana\nAU  - Costa, João\nPY  - 2025\nER  -'
  );
  assert.equal(ris.format, 'ris');
  assert.equal(ris.refs[0].type, 'article-newspaper');
  assert.equal(ris.refs[0].authors[0]?.family, 'Costa');

  const bib = detectAndParseBibContent(
    '@article{ferreira2023, author = {Ferreira, Ana}, title = {Semântica Formal}, journal = {Linguística}, year = {2023}}'
  );
  assert.equal(bib.format, 'bibtex');
  assert.equal(bib.refs[0].citeKey, 'ferreira2023');

  const empty = detectAndParseBibContent('texto livre sem formato');
  assert.equal(empty.format, 'unknown');
  assert.equal(empty.refs.length, 0);
});

test('parseZoteroSpecifier parses user, group, collection paths and URLs safely', () => {
  assert.deepEqual(parseZoteroSpecifier('users/475425'), {
    scope: 'users',
    id: '475425',
    collection: undefined,
  });
  assert.deepEqual(
    parseZoteroSpecifier('https://api.zotero.org/groups/2140196/collections/ABCD1234/items'),
    {
      scope: 'groups',
      id: '2140196',
      collection: 'ABCD1234',
    }
  );
  assert.deepEqual(parseZoteroSpecifier('groups:998877'), {
    scope: 'groups',
    id: '998877',
    collection: undefined,
  });
  assert.equal(parseZoteroSpecifier('http://127.0.0.1/invalid'), null);
});

test('normalizeOrcidId and mapOrcidWorksToCsl extract DOIs, years, journals, and URLs', () => {
  assert.equal(normalizeOrcidId('https://orcid.org/0000-0002-1825-0097'), '0000-0002-1825-0097');
  assert.equal(normalizeOrcidId('000000021825009x'), '0000-0002-1825-009X');
  assert.equal(normalizeOrcidId('not-an-orcid'), null);

  const refs = mapOrcidWorksToCsl(
    {
      group: [
        {
          'work-summary': [
            {
              'put-code': 91234,
              type: 'journal-article',
              title: { title: { value: 'Open Scholarly Infrastructure' } },
              'journal-title': { value: 'Journal of Open Science' },
              'publication-date': { year: { value: '2024' } },
              'external-ids': {
                'external-id': [
                  {
                    'external-id-type': 'doi',
                    'external-id-value': '10.1234/jos.2024.01',
                    'external-id-url': { value: 'https://doi.org/10.1234/jos.2024.01' },
                  },
                ],
              },
            },
          ],
        },
      ],
    },
    { family: 'Carreira', given: 'Nuno' }
  );

  assert.equal(refs.length, 1);
  assert.equal(refs[0].type, 'article-journal');
  assert.equal(refs[0].issuedYear, '2024');
  assert.equal(refs[0].doi, '10.1234/jos.2024.01');
  assert.equal(refs[0].containerTitle, 'Journal of Open Science');
  assert.equal(refs[0].citeKey, 'carreira2024');
});

test('extractCitationMentionTrigger detects bare @, delimiters, atom nodes, and skips email addresses', () => {
  assert.deepEqual(extractCitationMentionTrigger('@'), { query: '', triggerLength: 1 });
  assert.deepEqual(extractCitationMentionTrigger('Segundo @'), { query: '', triggerLength: 1 });
  assert.deepEqual(extractCitationMentionTrigger('Ver (@gehl'), { query: 'gehl', triggerLength: 5 });
  assert.deepEqual(extractCitationMentionTrigger('\uFFFC@ascher2010'), {
    query: 'ascher2010',
    triggerLength: 11,
  });
  assert.equal(extractCitationMentionTrigger('email@dominio.com'), null);
  assert.equal(extractCitationMentionTrigger('texto sem arroba'), null);
  assert.equal(extractCitationMentionTrigger('@gehl '), null);
});

test('filterCitationMentions returns sample references on bare @ and prioritizes key/author matches', () => {
  const allOnBare = filterCitationMentions(INITIAL_SAMPLE_CITATIONS, '', 8);
  assert.equal(allOnBare.length, INITIAL_SAMPLE_CITATIONS.length);

  const byAuthor = filterCitationMentions(INITIAL_SAMPLE_CITATIONS, 'gehl', 8);
  assert.equal(byAuthor[0]?.citeKey, 'gehl2013');

  const byTitleWord = filterCitationMentions(INITIAL_SAMPLE_CITATIONS, 'desigualdade', 8);
  assert.equal(byTitleWord[0]?.citeKey, 'harvey2014');

  const noMatch = filterCitationMentions(INITIAL_SAMPLE_CITATIONS, 'inexistente_xyz', 8);
  assert.equal(noMatch.length, 0);
});

test('computeCitationOrderIndexMap and formatCitationChipDisplay handle style switching, locators, and missing refs', () => {
  const orderMap = computeCitationOrderIndexMap(['ascher2010', 'gehl2013', 'ascher2010', 'harvey2014']);
  assert.equal(orderMap.get('ascher2010'), 1);
  assert.equal(orderMap.get('gehl2013'), 2);
  assert.equal(orderMap.get('harvey2014'), 3);

  assert.equal(
    formatCitationChipDisplay({
      citeKey: 'gehl2013',
      mode: 'parenthetical',
      locator: 'p. 42',
      citations: INITIAL_SAMPLE_CITATIONS,
      style: 'apa-7',
    }),
    '(Gehl, 2013, p. 42)'
  );

  assert.equal(
    formatCitationChipDisplay({
      citeKey: 'gehl2013',
      mode: 'narrative',
      locator: 'p. 42',
      citations: INITIAL_SAMPLE_CITATIONS,
      style: 'apa-7',
    }),
    'Gehl (2013, p. 42)'
  );

  assert.equal(
    formatCitationChipDisplay({
      citeKey: 'gehl2013',
      mode: 'parenthetical',
      locator: 'p. 42',
      citations: INITIAL_SAMPLE_CITATIONS,
      style: 'abnt-2023',
    }),
    '(Gehl, 2013, p. 42)'
  );

  assert.equal(
    formatCitationChipDisplay({
      citeKey: 'gehl2013',
      mode: 'parenthetical',
      locator: 'p. 42',
      citations: INITIAL_SAMPLE_CITATIONS,
      style: 'abnt-2002',
    }),
    '(GEHL, 2013, p. 42)'
  );

  assert.equal(
    formatCitationChipDisplay({
      citeKey: 'gehl2013',
      mode: 'parenthetical',
      locator: 'p. 42',
      citations: INITIAL_SAMPLE_CITATIONS,
      style: 'ieee',
      numericIndex: orderMap.get('gehl2013'),
    }),
    '[2, p. 42]'
  );

  assert.equal(
    formatCitationChipDisplay({
      citeKey: 'desconhecida2025',
      mode: 'parenthetical',
      locator: 'cap. 2',
      citations: INITIAL_SAMPLE_CITATIONS,
      style: 'apa-7',
    }),
    '(@desconhecida2025, cap. 2)'
  );
});

test('normalizeCitationLocator handles single pages, page ranges, and non-page locators across styles', () => {
  assert.equal(normalizeCitationLocator('42'), 'p. 42');
  assert.equal(normalizeCitationLocator('p.42'), 'p. 42');
  assert.equal(normalizeCitationLocator('42-45'), 'pp. 42–45');
  assert.equal(normalizeCitationLocator('p. 42-45'), 'pp. 42–45');
  assert.equal(normalizeCitationLocator('42 a 45'), 'pp. 42–45');
  assert.equal(normalizeCitationLocator('cap. 3'), 'cap. 3');
  assert.equal(normalizeCitationLocator('  '), '');

  const gehl = INITIAL_SAMPLE_CITATIONS.find((c) => c.citeKey === 'gehl2013')!;
  assert.equal(
    formatInlineCitation(gehl, { style: 'apa-7', mode: 'parenthetical', locator: '42-45' }),
    '(Gehl, 2013, pp. 42–45)'
  );
  assert.equal(
    formatInlineCitation(gehl, { style: 'mla', mode: 'parenthetical', locator: '42-45' }),
    '(Gehl 42–45)'
  );
  assert.equal(
    formatInlineCitation(gehl, {
      style: 'vancouver',
      mode: 'narrative',
      locator: '42-45',
      numericIndex: 1,
    }),
    'Gehl (1, pp. 42–45)'
  );
});

test('findDirectQuotesMissingPages and validateCitations warn on direct and long quotes missing pages', () => {
  const html = [
    '<p>Segundo um estudo clássico, "a cidade viva exige escala humana" <span data-type="citation" data-cite-key="gehl2013" data-mode="parenthetical" data-locator="">(Gehl, 2013)</span>.</p>',
    '<blockquote class="long-quote"><p>Citação longa com mais de quarenta palavras sem página atribuída <span data-type="citation" data-cite-key="ascher2010" data-mode="parenthetical" data-locator="">(Ascher, 2010)</span>.</p></blockquote>',
    '<blockquote class="long-quote"><p>Citação longa correta com página atribuída <span data-type="citation" data-cite-key="harvey2014" data-mode="parenthetical" data-locator="pp. 45–46">(Harvey et al., 2014, pp. 45–46)</span>.</p></blockquote>',
    '<p>Paráfrase normal sem necessidade de página <span data-type="citation" data-cite-key="harvey2014" data-mode="parenthetical" data-locator="">(Harvey et al., 2014)</span>.</p>',
  ].join('\n');

  const missing = findDirectQuotesMissingPages(html);
  assert.deepEqual(missing, [
    { citeKey: 'ascher2010', kind: 'long' },
    { citeKey: 'gehl2013', kind: 'short' },
  ]);

  const issues = validateCitations(html, INITIAL_SAMPLE_CITATIONS);
  assert.ok(issues.some((i) => i.citeKey === 'gehl2013' && i.title.includes('Citação direta sem página')));
  assert.ok(issues.some((i) => i.citeKey === 'ascher2010' && i.title.includes('Citação longa sem página')));
  assert.ok(!issues.some((i) => i.citeKey === 'harvey2014' && i.id.startsWith('cite-direct-no-page-')));
});

test('reference deduplication detects DOI, ISBN, and normalized titles and consolidates metadata', () => {
  assert.equal(normalizeDoiForCompare('https://doi.org/10.1000/URB.2022.018 '), '10.1000/urb.2022.018');
  assert.equal(
    normalizeTitleForCompare('Direito à Cidade e Desigualdade Socioespacial Contemporânea!'),
    'direito a cidade e desigualdade socioespacial contemporanea'
  );

  const dupByDoi = findDuplicateReference(
    {
      id: 'new-doi',
      citeKey: 'harvey_dup',
      type: 'article-journal',
      title: 'Título diferente da base',
      authors: [{ family: 'Harvey', given: 'D.' }],
      issuedYear: '2022',
      doi: 'https://doi.org/10.1000/URB.2022.018',
    },
    INITIAL_SAMPLE_CITATIONS
  );
  assert.equal(dupByDoi?.existing.citeKey, 'harvey2014');
  assert.equal(dupByDoi?.reason, 'doi');

  const dupByTitle = findDuplicateReference(
    {
      id: 'new-title',
      citeKey: 'gehl_dup',
      type: 'book',
      title: 'Cidades para pessoas',
      authors: [{ family: 'Gehl', given: 'Jan' }],
      issuedYear: '2013',
      isbn: '978-85-273-0953-0',
    },
    INITIAL_SAMPLE_CITATIONS
  );
  assert.equal(dupByTitle?.existing.citeKey, 'gehl2013');
  assert.equal(dupByTitle?.reason, 'title-author-year');

  const batchResult = deduplicateIncomingReferences(
    [
      {
        id: 'inc-1',
        citeKey: 'gehl_import',
        type: 'book',
        title: 'Cidades para pessoas',
        authors: [{ family: 'Gehl', given: 'Jan' }],
        issuedYear: '2013',
        isbn: '978-85-273-0953-0',
        url: 'https://exemplo.org/gehl',
        addedAt: 999,
      },
      {
        id: 'inc-2',
        citeKey: 'jacobs1961',
        type: 'book',
        title: 'Morte e Vida de Grandes Cidades',
        authors: [{ family: 'Jacobs', given: 'Jane' }],
        issuedYear: '1961',
        addedAt: 1000,
      },
      {
        id: 'inc-3',
        citeKey: 'jacobs1961_copy',
        type: 'book',
        title: 'Morte e vida de grandes cidades',
        authors: [{ family: 'Jacobs', given: 'J.' }],
        issuedYear: '1961',
        publisher: 'WMF Martins Fontes',
        addedAt: 1001,
      },
    ],
    INITIAL_SAMPLE_CITATIONS
  );
  assert.equal(batchResult.added.length, 1);
  assert.equal(batchResult.added[0].citeKey, 'jacobs1961');
  assert.equal(batchResult.added[0].publisher, 'WMF Martins Fontes');
  assert.equal(batchResult.skippedDuplicates.length, 2);
  assert.equal(batchResult.updatedExisting.length, 1);
  assert.equal(batchResult.updatedExisting[0].isbn, '978-85-273-0953-0');
});

test('findLibraryDuplicateGroups and mergeLibraryDuplicates consolidate duplicates preserving cited keys', () => {
  const withDupes = [
    ...INITIAL_SAMPLE_CITATIONS,
    {
      ...INITIAL_SAMPLE_CITATIONS[0],
      id: 'dup-gehl',
      citeKey: 'gehl2013a',
      url: 'https://editora.example/gehl',
    },
  ];
  const groups = findLibraryDuplicateGroups(withDupes);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].duplicates[0].ref.citeKey, 'gehl2013a');

  const merged = mergeLibraryDuplicates(
    withDupes,
    '<p>Texto cita <span data-type="citation" data-cite-key="gehl2013a">(Gehl, 2013)</span>.</p>'
  );
  assert.equal(merged.mergedCount, 1);
  assert.equal(merged.library.length, INITIAL_SAMPLE_CITATIONS.length);
  assert.deepEqual(merged.keyRenames, [{ from: 'gehl2013', to: 'gehl2013a' }]);
  assert.equal(
    merged.library.find((r) => r.citeKey === 'gehl2013a')?.url,
    'https://editora.example/gehl'
  );
});
