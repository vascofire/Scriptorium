import test from 'node:test';
import assert from 'node:assert/strict';
import type { CslReference } from '../types/editor';
import {
  BUILT_IN_CITATION_STYLE_PRESETS,
  cloneCitationStylePreset,
  computePresetExamples,
  createBlankCitationStylePreset,
  formatBibliographyEntryHtmlFromPreset,
  formatInlineCitationFromPreset,
  normalizeCitationStylePreset,
  parseImportedCitationStyleJson,
  renderBibliographyTemplate,
  sortBibliographyFromPreset,
} from './citationRulesEngine';
import {
  formatBibliographyEntryHtml,
  formatInlineCitation,
  getCitationStyleSummaryInfo,
  setCustomCitationStylePresets,
  sortBibliography,
} from './citations';
import { buildCatalogPackJson, parseImportedCatalogPackJson } from './projectStorage';
import { BUILT_IN_PROFILES } from '../data/academicCatalog';

const SAMPLE_ARTICLE: CslReference = {
  id: 'ref-a',
  citeKey: 'silva2024',
  type: 'article-journal',
  title: 'Arquitetura de sistemas académicos com <script>alert(1)</script> rigor',
  containerTitle: 'Revista Lusófona de Ciência',
  authors: [
    { family: 'Silva', given: 'Ana Paula' },
    { family: 'Costa', given: 'Pedro' },
    { family: 'Mendes', given: 'João' },
  ],
  issuedYear: '2024',
  volume: '14',
  issue: '2',
  pages: '101–125',
  doi: '10.1234/rlc.2024.14.2',
  addedAt: 1,
};

const SAMPLE_BOOK_NO_LOCALE: CslReference = {
  id: 'ref-b',
  citeKey: 'ferreira2022',
  type: 'book',
  title: 'Ensaios sobre Metodologia',
  authors: [{ family: 'Ferreira', given: 'Carlos' }],
  issuedYear: '2022',
  publisher: 'Edições Académicas',
  addedAt: 2,
};

test('Declarative rule engine supports conditional {{...}}, fallbacks, formatting, and escapes HTML', () => {
  const apa7 = BUILT_IN_CITATION_STYLE_PRESETS.find((p) => p.id === 'apa-7')!;
  const html = formatBibliographyEntryHtmlFromPreset(SAMPLE_ARTICLE, apa7);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));

  const tpl =
    '{authorsDot} **{title}**.{{ v. {volume}{{ ({issue})}}.}} {place|[S.l.]}: {publisher|[s.n.]}, {year}.{{ DOI: {doiUrl}.}}';
  const renderedWithEmptyOptionals = renderBibliographyTemplate(tpl, SAMPLE_BOOK_NO_LOCALE, apa7);
  assert.ok(renderedWithEmptyOptionals.includes('<b>Ensaios sobre Metodologia</b>.'));
  assert.ok(renderedWithEmptyOptionals.includes('[S.l.]: Edições Académicas, 2022.'));
  assert.ok(!renderedWithEmptyOptionals.includes('v. '));
  assert.ok(!renderedWithEmptyOptionals.includes('DOI:'));
});

test('Cloned custom preset overrides inline rules, bibliography formatting, sorting, and per-type templates cleanly', () => {
  const abnt = BUILT_IN_CITATION_STYLE_PRESETS.find((p) => p.id === 'abnt-2023')!;
  const custom = cloneCitationStylePreset(abnt, {
    id: 'cite-custom-ucan-2026',
    name: 'ABNT UCAN (Caixa Baixa + Ordem Citação)',
    shortName: 'ABNT UCAN',
  });

  // Customize inline: Title Case inside parenthetical, "e" between 2 authors, colon locator
  custom.inline.parentheticalAuthorCase = 'normal';
  custom.inline.twoAuthorsConnectorParenthetical = 'e';
  custom.inline.etAlThreshold = 3;
  custom.inline.locatorMode = 'strip-prefix';
  custom.inline.locatorSeparatorParenthetical = ': ';

  // Customize bibliography: cited-order, LAST_INITIALS_DOT, custom book template + thesis override
  custom.bibliography.sortOrder = 'cited-order';
  custom.bibliography.nameFormat = 'LAST_INITIALS_DOT';
  custom.templates.book = '{authorsDot} *{title}* ({{ {edition}, }}{place|[S.l.]}: {publisher|[s.n.]}, {year}).';
  custom.templates.typeOverrides = {
    thesis: '{authorsDot} {title} [Tese Custom, {year}].',
  };

  // Register globally via citations.ts bridge
  setCustomCitationStylePresets([custom]);
  try {
    const inline3 = formatInlineCitation(SAMPLE_ARTICLE, {
      style: custom.id,
      mode: 'parenthetical',
      locator: '42',
    });
    assert.equal(inline3, '(Silva et al., 2024: 42)');

    const inlineBook = formatInlineCitation(SAMPLE_BOOK_NO_LOCALE, {
      style: custom.id,
      mode: 'narrative',
      locator: '15–18',
    });
    assert.equal(inlineBook, 'Ferreira (2022, 15–18)');

    const bibBook = formatBibliographyEntryHtml(SAMPLE_BOOK_NO_LOCALE, custom.id);
    assert.equal(
      bibBook,
      'Ferreira, C. <i>Ensaios sobre Metodologia</i> ([S.l.]: Edições Académicas, 2022).'
    );

    const thesisRef: CslReference = { ...SAMPLE_BOOK_NO_LOCALE, id: 't1', type: 'thesis' };
    const bibThesis = formatBibliographyEntryHtml(thesisRef, custom.id);
    assert.equal(bibThesis, 'Ferreira, C. Ensaios sobre Metodologia [Tese Custom, 2022].');

    // Sorting uses cited-order override even on an author-date style
    const sorted = sortBibliography([SAMPLE_ARTICLE, SAMPLE_BOOK_NO_LOCALE], custom.id, [
      'ferreira2022',
      'silva2024',
    ]);
    assert.equal(sorted[0].citeKey, 'ferreira2022');
    assert.equal(sorted[1].citeKey, 'silva2024');

    const summary = getCitationStyleSummaryInfo(custom.id);
    assert.equal(summary.name, 'ABNT UCAN (Caixa Baixa + Ordem Citação)');
    assert.equal(summary.isBuiltIn, false);
  } finally {
    setCustomCitationStylePresets([]);
  }
});

test('Blank preset, JSON import/export, and ScriptoriumCatalogPack preserve custom citation rules', () => {
  const blank = createBlankCitationStylePreset('Minha Norma Jurídica');
  blank.inline.citationKind = 'numeric';
  blank.inline.parentheticalWrap = '[]';
  blank.system = 'numerico';

  const normalized = normalizeCitationStylePreset(blank);
  assert.equal(normalized.system, 'numerico');
  assert.equal(normalized.isBuiltIn, false);

  const examples = computePresetExamples(normalized);
  assert.equal(examples.parentheticalExample, '[1, p. 45]');

  const imported = parseImportedCitationStyleJson(JSON.stringify(normalized));
  assert.ok(imported);
  assert.equal(imported.name, 'Minha Norma Jurídica');
  assert.equal(imported.inline.parentheticalWrap, '[]');
  assert.equal(parseImportedCitationStyleJson('not valid json'), null);

  const packJson = buildCatalogPackJson({
    profiles: [BUILT_IN_PROFILES[0]],
    citationStyles: [normalized],
  });
  const parsedPack = parseImportedCatalogPackJson(packJson);
  assert.ok(parsedPack);
  assert.equal(parsedPack.citationStyles?.length, 1);
  assert.equal(parsedPack.citationStyles?.[0].name, 'Minha Norma Jurídica');

  const bibSorted = sortBibliographyFromPreset([SAMPLE_BOOK_NO_LOCALE, SAMPLE_ARTICLE], BUILT_IN_CITATION_STYLE_PRESETS[0], []);
  assert.equal(bibSorted[0].citeKey, 'ferreira2022');
});

test('edition abbreviation period is preserved in APA 7 and does not double-dot in ABNT', () => {
  const bookWithEd = {
    ...SAMPLE_BOOK_NO_LOCALE,
    edition: '2.ª ed.',
  };
  const apaPreset = BUILT_IN_CITATION_STYLE_PRESETS.find((p) => p.id === 'apa-7')!;
  const abntPreset = BUILT_IN_CITATION_STYLE_PRESETS.find((p) => p.id === 'abnt-2023')!;

  const apaHtml = formatBibliographyEntryHtmlFromPreset(bookWithEd, apaPreset, 1);
  assert.ok(apaHtml.includes('(2.ª ed.)'), `Expected (2.ª ed.) in APA output, got: ${apaHtml}`);

  const abntHtml = formatBibliographyEntryHtmlFromPreset(bookWithEd, abntPreset, 1);
  assert.ok(abntHtml.includes('2.ª ed.'), `Expected 2.ª ed. in ABNT output, got: ${abntHtml}`);
  assert.ok(!abntHtml.includes('ed..'), `Unexpected double dot in ABNT output: ${abntHtml}`);
});

