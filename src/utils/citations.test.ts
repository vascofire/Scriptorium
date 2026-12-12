import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAndParseBibContent,
  mapOrcidWorksToCsl,
  normalizeOrcidId,
  parseCslJson,
  parseZoteroSpecifier,
} from './citations';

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
