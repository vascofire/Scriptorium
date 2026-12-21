import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_PROFILES,
  SOURCE_REFS,
  UCAN_ISUP_JURY_RUBRICS,
  verifyAllCatalogSourceRefs,
} from '../data/academicCatalog';
import {
  formatBibliographyEntryHtml,
  formatInlineCitation,
} from './citations';
import {
  buildCatalogPackJson,
  parseImportedCatalogPackJson,
} from './projectStorage';
import type { CslReference } from '../types/editor';

const BOOK_ONE_AUTHOR: CslReference = {
  id: 'ref-eco',
  citeKey: 'eco1983',
  type: 'book',
  title: 'Como se faz uma tese',
  authors: [{ family: 'Eco', given: 'Umberto' }],
  issuedYear: '1983',
  publisherPlace: 'São Paulo',
  publisher: 'Perspectiva',
  addedAt: 1,
};

const ARTICLE_TWO_AUTHORS: CslReference = {
  id: 'ref-gh',
  citeKey: 'gregor2013',
  type: 'article-journal',
  title: 'Positioning and presenting design science research for maximum impact',
  containerTitle: 'MIS Quarterly',
  authors: [
    { family: 'Gregor', given: 'Shirley' },
    { family: 'Hevner', given: 'Alan R.' },
  ],
  issuedYear: '2013',
  volume: '37',
  issue: '2',
  pages: '337–355',
  doi: '10.25300/MISQ/2013/37.2.01',
  addedAt: 2,
};

const ARTICLE_FOUR_AUTHORS: CslReference = {
  id: 'ref-four',
  citeKey: 'silva2024',
  type: 'article-journal',
  title: 'Gestão pública e inovação municipal em Luanda',
  containerTitle: 'Revista Angolana de Ciências Sociais',
  authors: [
    { family: 'Silva', given: 'Ana' },
    { family: 'Costa', given: 'Pedro' },
    { family: 'Mendes', given: 'João' },
    { family: 'Dias', given: 'Maria' },
  ],
  issuedYear: '2024',
  volume: '12',
  issue: '1',
  pages: '45–68',
  addedAt: 3,
};

const CHAPTER_REF: CslReference = {
  id: 'ref-cap',
  citeKey: 'carvalho2010',
  type: 'chapter',
  title: 'Estratégia empresarial e legitimidade',
  containerTitle: 'Manual de Estratégia',
  editors: 'Carvalho, J.; Filipe, J.',
  authors: [
    { family: 'Carvalho', given: 'José' },
    { family: 'Filipe', given: 'João' },
  ],
  issuedYear: '2010',
  publisherPlace: 'Lisboa',
  publisher: 'Edições Sílabo',
  pages: '62–82',
  addedAt: 4,
};

test('ABNT Atual (NBR 10520:2023 + NBR 6023:2025) and ABNT Anterior (2002 + 2018) formatting', () => {
  assert.equal(
    formatInlineCitation(BOOK_ONE_AUTHOR, { style: 'abnt-2023', mode: 'parenthetical', locator: '42' }),
    '(Eco, 1983, p. 42)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_TWO_AUTHORS, { style: 'abnt-2023', mode: 'parenthetical' }),
    '(Gregor; Hevner, 2013)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_TWO_AUTHORS, { style: 'abnt-2023', mode: 'narrative' }),
    'Gregor e Hevner (2013)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_FOUR_AUTHORS, { style: 'abnt-2023', mode: 'parenthetical' }),
    '(Silva et al., 2024)'
  );
  assert.equal(
    formatInlineCitation(BOOK_ONE_AUTHOR, { style: 'abnt-2002', mode: 'parenthetical', locator: '42' }),
    '(ECO, 1983, p. 42)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_TWO_AUTHORS, { style: 'abnt-2002', mode: 'parenthetical' }),
    '(GREGOR; HEVNER, 2013)'
  );

  const abntBook = formatBibliographyEntryHtml(BOOK_ONE_AUTHOR, 'abnt-2023');
  assert.ok(abntBook.includes('ECO, Umberto.'));
  assert.ok(abntBook.includes('<b>Como se faz uma tese</b>.'));
  assert.ok(abntBook.includes('São Paulo: Perspectiva, 1983.'));

  const abntArticle = formatBibliographyEntryHtml(ARTICLE_TWO_AUTHORS, 'abnt-2023');
  assert.ok(abntArticle.includes('GREGOR, Shirley; HEVNER, Alan R.'));
  assert.ok(abntArticle.includes('<b>MIS Quarterly</b>'));
  assert.ok(abntArticle.includes('v. 37, n. 2, p. 337–355, 2013.'));
  assert.ok(abntArticle.includes('DOI: https://doi.org/10.25300/MISQ/2013/37.2.01.'));

  const abntChapter = formatBibliographyEntryHtml(CHAPTER_REF, 'abnt-2023');
  assert.ok(abntChapter.includes('Em: Carvalho, J.; Filipe, J. <b>Manual de Estratégia</b>.'));
  assert.ok(abntChapter.includes('p. 62–82.'));
});

test('APA 7, APA 6, and NP ISO 690:2024 inline and bibliography rules', () => {
  assert.equal(
    formatInlineCitation(ARTICLE_FOUR_AUTHORS, { style: 'apa-7', mode: 'parenthetical' }),
    '(Silva et al., 2024)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_FOUR_AUTHORS, { style: 'apa-6', mode: 'parenthetical', firstMention: true }),
    '(Silva, Costa, Mendes, & Dias, 2024)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_FOUR_AUTHORS, { style: 'apa-6', mode: 'parenthetical', firstMention: false }),
    '(Silva et al., 2024)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_TWO_AUTHORS, { style: 'np-iso-690-2024', mode: 'parenthetical', locator: '340' }),
    '(GREGOR; HEVNER, 2013, p. 340)'
  );

  const apa7Article = formatBibliographyEntryHtml(ARTICLE_TWO_AUTHORS, 'apa-7');
  assert.ok(apa7Article.includes('Gregor, S., &amp; Hevner, A. R. (2013).'));
  assert.ok(apa7Article.includes('<i>MIS Quarterly</i>, <i>37</i>(2), 337–355.'));
  assert.ok(apa7Article.includes('https://doi.org/10.25300/MISQ/2013/37.2.01'));

  const np690Book = formatBibliographyEntryHtml(BOOK_ONE_AUTHOR, 'np-iso-690-2024');
  assert.ok(np690Book.includes('ECO, Umberto – <i>Como se faz uma tese</i>. São Paulo: Perspectiva, 1983.'));
});

test('Harvard, MLA 9, Chicago, Vancouver, and IEEE official-style formatting', () => {
  assert.equal(
    formatInlineCitation(BOOK_ONE_AUTHOR, { style: 'mla', mode: 'parenthetical', locator: '15' }),
    '(Eco 15)'
  );
  assert.equal(
    formatInlineCitation(BOOK_ONE_AUTHOR, { style: 'chicago', mode: 'parenthetical', locator: '15' }),
    '(Eco 1983, 15)'
  );
  assert.equal(
    formatInlineCitation(ARTICLE_TWO_AUTHORS, { style: 'harvard', mode: 'parenthetical' }),
    '(Gregor and Hevner, 2013)'
  );
  assert.equal(
    formatInlineCitation(BOOK_ONE_AUTHOR, { style: 'ieee', mode: 'parenthetical', numericIndex: 3 }),
    '[3]'
  );
  assert.equal(
    formatInlineCitation(BOOK_ONE_AUTHOR, { style: 'vancouver', mode: 'parenthetical', numericIndex: 4 }),
    '(4)'
  );

  const harvardArt = formatBibliographyEntryHtml(ARTICLE_TWO_AUTHORS, 'harvard');
  assert.ok(harvardArt.includes("Gregor, S. and Hevner, A. R. (2013) 'Positioning and presenting design science research for maximum impact', <i>MIS Quarterly</i>, 37(2), pp. 337–355."));

  const mlaArt = formatBibliographyEntryHtml(ARTICLE_TWO_AUTHORS, 'mla');
  assert.ok(mlaArt.includes('Gregor, Shirley, and Alan R. Hevner. "Positioning and presenting design science research for maximum impact." <i>MIS Quarterly</i>, vol. 37, no. 2, 2013, pp. 337–355'));

  const vancArt = formatBibliographyEntryHtml(ARTICLE_TWO_AUTHORS, 'vancouver', 2);
  assert.ok(vancArt.startsWith('2. Gregor S, Hevner AR. Positioning and presenting design science research for maximum impact. MIS Quarterly. 2013;37(2):337–355.'));

  const ieeeArt = formatBibliographyEntryHtml(ARTICLE_TWO_AUTHORS, 'ieee', 5);
  assert.ok(ieeeArt.startsWith('[5] S. Gregor and A. R. Hevner, "Positioning and presenting design science research for maximum impact," <i>MIS Quarterly</i>, vol. 37, no. 2, pp. 337–355, 2013'));

  const ieeeFour = formatBibliographyEntryHtml(ARTICLE_FOUR_AUTHORS, 'ieee', 6);
  assert.ok(ieeeFour.startsWith('[6] A. Silva, P. Costa, J. Mendes, and M. Dias,'));

  const chicagoArt = formatBibliographyEntryHtml(ARTICLE_TWO_AUTHORS, 'chicago');
  assert.ok(chicagoArt.includes('Gregor, Shirley, e Hevner, Alan R. 2013. "Positioning and presenting design science research for maximum impact." <i>MIS Quarterly</i> 37, n.º 2: 337–355.'));
});

test('Angolan built-in profiles (UAN FCS/DGAP & UCAN ISUP JP II) and official 20-point rubric', () => {
  assert.equal(verifyAllCatalogSourceRefs().valid, true);
  assert.equal(SOURCE_REFS.UAN_FCS_TFC_2021.status, 'verificado');
  assert.equal(SOURCE_REFS.UCAN_ISUP_2016.status, 'verificado');

  const uan = BUILT_IN_PROFILES.find((p) => p.id === 'uan-fcs-dgap');
  const ucan = BUILT_IN_PROFILES.find((p) => p.id === 'ucan-isup-jp2');
  assert.ok(uan && ucan);

  // Margens oficiais UAN & UCAN: sup 3, inf 2, esq 3.5, dir 2 cm
  for (const prof of [uan, ucan]) {
    assert.equal(prof.page.size, 'A4');
    assert.equal(prof.page.marginTopCm, 3.0);
    assert.equal(prof.page.marginBottomCm, 2.0);
    assert.equal(prof.page.marginLeftCm, 3.5);
    assert.equal(prof.page.marginRightCm, 2.0);
    assert.equal(prof.typography.fontFamily, 'Times New Roman');
    assert.equal(prof.typography.fontSizePt, 12);
    assert.equal(prof.typography.lineSpacing, 1.5);
    assert.equal(prof.pagination.numberPosition, 'bottom-right');
  }

  assert.equal(uan.defaultCitationStyle, 'apa-6');
  assert.equal(uan.limits?.titleMaxWords, 12);
  assert.equal(uan.limits?.abstractMaxWords, 500);
  assert.equal(ucan.pagination.preTextualNumbering, 'roman-lower');
  assert.equal(ucan.headings.h1Uppercase, true);
  assert.equal(ucan.limits?.abstractMaxWords, 250);
  assert.equal(ucan.limits?.bodyMaxWords, 15000);

  // Rubrica oficial UCAN soma exatamente 20 valores
  const totalValues = UCAN_ISUP_JURY_RUBRICS.reduce((acc, r) => {
    const match = (r.weightLabel || '').replace(',', '.').match(/[\d.]+/);
    return acc + (match ? Number(match[0]) : 0);
  }, 0);
  assert.equal(totalValues, 20);
});

test('CatalogPack JSON export and import roundtrip supports packs, single profiles, and rejects invalid JSON', () => {
  const uan = BUILT_IN_PROFILES.find((p) => p.id === 'uan-fcs-dgap')!;
  const packJson = buildCatalogPackJson({
    profiles: [uan],
    juryRubrics: UCAN_ISUP_JURY_RUBRICS,
  });

  const parsed = parseImportedCatalogPackJson(packJson);
  assert.ok(parsed);
  assert.equal(parsed.format, 'scriptorium-catalog-pack');
  assert.equal(parsed.profiles.length, 1);
  assert.equal(parsed.profiles[0].isBuiltIn, false);
  assert.equal(parsed.profiles[0].page.marginLeftCm, 3.5);
  assert.equal(parsed.juryRubrics?.length, 10);

  // Aceita também um perfil único (.profile.json)
  const singleParsed = parseImportedCatalogPackJson(JSON.stringify(uan));
  assert.ok(singleParsed);
  assert.equal(singleParsed.profiles.length, 1);

  // Rejeita entradas inválidas
  assert.equal(parseImportedCatalogPackJson('not json'), null);
  assert.equal(parseImportedCatalogPackJson(JSON.stringify({ format: 'scriptorium-catalog-pack', profiles: [] })), null);
});
