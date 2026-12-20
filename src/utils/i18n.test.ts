import test from 'node:test';
import assert from 'node:assert/strict';
import { UI_STRINGS, pickLocale, t, type UiStringKey } from './i18n';
import { filterSettingsCategories, getSettingsCategories } from './appSettings';

test('UI_STRINGS has identical non-empty keys in Portuguese and English', () => {
  const ptTopKeys = Object.keys(UI_STRINGS.pt).sort();
  const enTopKeys = Object.keys(UI_STRINGS.en).sort();
  assert.deepEqual(enTopKeys, ptTopKeys);

  for (const key of ptTopKeys) {
    const ptVal = UI_STRINGS.pt[key as keyof typeof UI_STRINGS.pt];
    const enVal = UI_STRINGS.en[key as keyof typeof UI_STRINGS.en];
    if (typeof ptVal === 'string') {
      assert.equal(typeof enVal, 'string');
      assert.ok(ptVal.trim().length > 0, `pt.${key} must not be empty`);
      assert.ok((enVal as string).trim().length > 0, `en.${key} must not be empty`);
    } else {
      const subPt = Object.keys(ptVal).sort();
      const subEn = Object.keys(enVal as Record<string, string>).sort();
      assert.deepEqual(subEn, subPt, `Group ${key} keys must match`);
      for (const sub of subPt) {
        assert.ok((ptVal as Record<string, string>)[sub].trim().length > 0);
        assert.ok((enVal as Record<string, string>)[sub].trim().length > 0);
      }
    }
  }
});

test('t() and pickLocale() switch cleanly between pt and en', () => {
  assert.equal(t('pt', 'menuFile'), 'Arquivo');
  assert.equal(t('en', 'menuFile'), 'File');
  assert.equal(t('en', 'session.start' as UiStringKey), 'Start');
  assert.equal(pickLocale('pt', 'Cancelar', 'Cancel'), 'Cancelar');
  assert.equal(pickLocale('en', 'Cancelar', 'Cancel'), 'Cancel');
});

test('getSettingsCategories and filterSettingsCategories support English labels and search', () => {
  const enCats = getSettingsCategories('en');
  assert.equal(enCats.length, 7);
  assert.equal(enCats[0].label, 'General');
  assert.ok(filterSettingsCategories('provider', 'en').some((c) => c.id === 'ia'));

  const foundPaper = filterSettingsCategories('paper', 'en');
  assert.equal(foundPaper.length, 1);
  assert.equal(foundPaper[0].id, 'academico');

  const foundSave = filterSettingsCategories('autosave', 'en');
  assert.ok(foundSave.some((c) => c.id === 'guardar'));
});

import {
  formatUiDate,
  getLocalizedCslShortLabel,
  getLocalizedMethodology,
  getLocalizedWorkMode,
} from './i18n';

test('getLocalizedWorkMode, getLocalizedMethodology, and getLocalizedCslShortLabel support pt/en', () => {
  const wmEn = getLocalizedWorkMode('en', 'dissertacao', {
    name: 'Dissertação de Mestrado',
    shortName: 'Dissertação',
    description: 'PT desc',
  });
  assert.equal(wmEn.name, 'Master’s Dissertation');
  assert.equal(wmEn.shortName, 'Dissertation');

  const wmPt = getLocalizedWorkMode('pt', 'dissertacao', {
    name: 'Dissertação de Mestrado',
    shortName: 'Dissertação',
  });
  assert.equal(wmPt.name, 'Dissertação de Mestrado');

  const methEn = getLocalizedMethodology('en', 'qualitativa', {
    name: 'Qualitativa',
    summary: 'PT',
  });
  assert.match(methEn.name, /Qualitative/i);

  assert.equal(getLocalizedCslShortLabel('en', 'article-journal', 'Periódico'), 'Journal');
  assert.equal(getLocalizedCslShortLabel('pt', 'article-journal', 'Periódico'), 'Periódico');
  assert.ok(formatUiDate(Date.now(), 'en').length > 4);
});

import { CHART_COLOR_PALETTES, createDefaultChartSpec } from './chartSvg';
import { analyzeVennFunctionRelation } from './mathDiagrams';
import { ACADEMIC_FORMULA_TEMPLATES } from '../components/equation/EquationRibbon';
import { ARTICLE_TEMPLATES } from '../data/editorialData';

import { MATH_SYMBOLS } from './mathAst';

test('Chart defaults, Venn analysis, formula templates, math symbols, and document templates provide complete English labels', () => {
  const cartEn = createDefaultChartSpec('cartesian', 'en');
  assert.equal(cartEn.title, 'Quadratic and Linear Function Plot');
  assert.equal(cartEn.sourceNote, 'Own elaboration');
  const barEn = createDefaultChartSpec('bar', 'en');
  assert.equal(barEn.xLabel, 'Categories');
  assert.equal(barEn.dataSeries?.[0]?.label, 'Experimental Group');

  for (const [id, meta] of Object.entries(CHART_COLOR_PALETTES)) {
    assert.ok(meta.labelEn && meta.labelEn.trim().length > 0, `Palette ${id} missing labelEn`);
  }

  const relEn = analyzeVennFunctionRelation('1, 2', 'a, b', [{ from: '1', to: 'a' }, { from: '2', to: 'b' }], 'en');
  assert.equal(relEn.classification, 'Bijective Function (injective & surjective)');

  for (const tpl of ACADEMIC_FORMULA_TEMPLATES) {
    assert.ok(tpl.nameEn && tpl.nameEn.trim().length > 0, `Formula ${tpl.id} missing nameEn`);
    assert.ok(tpl.categoryEn && tpl.categoryEn.trim().length > 0, `Formula ${tpl.id} missing categoryEn`);
  }

  for (const sym of MATH_SYMBOLS) {
    assert.ok(sym.titleEn && sym.titleEn.trim().length > 0, `Symbol ${sym.latex} missing titleEn`);
  }

  for (const docTpl of ARTICLE_TEMPLATES) {
    assert.ok(docTpl.nameEn && docTpl.nameEn.trim().length > 0, `Doc template ${docTpl.id} missing nameEn`);
    assert.ok(docTpl.descriptionEn && docTpl.descriptionEn.trim().length > 0, `Doc template ${docTpl.id} missing descriptionEn`);
    assert.ok(docTpl.categoryEn && docTpl.categoryEn.trim().length > 0, `Doc template ${docTpl.id} missing categoryEn`);
  }
});
