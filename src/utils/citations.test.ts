import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCitationOrderIndexMap,
  detectAndParseBibContent,
  extractCitationMentionTrigger,
  filterCitationMentions,
  formatCitationChipDisplay,
  mapOrcidWorksToCsl,
  normalizeOrcidId,
  parseCslJson,
  parseZoteroSpecifier,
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
