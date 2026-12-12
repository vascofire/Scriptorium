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
  assert.equal(enCats.length, 6);
  assert.equal(enCats[0].label, 'General');

  const foundPaper = filterSettingsCategories('paper', 'en');
  assert.equal(foundPaper.length, 1);
  assert.equal(foundPaper[0].id, 'academico');

  const foundSave = filterSettingsCategories('autosave', 'en');
  assert.ok(foundSave.some((c) => c.id === 'guardar'));
});
